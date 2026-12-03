BEGIN;

DROP POLICY IF EXISTS "Users update own draft bookings" ON public.bookings;
DROP POLICY IF EXISTS "Users create own bookings" ON public.bookings;

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (status IN (
    'Draft',
    'Pending Review',
    'Awaiting Venue Confirmation',
    'Payment Pending',
    'Confirmed',
    'Scheduled',
    'Completed',
    'Rejected',
    'Cancelled'
  ));

ALTER TABLE public.user_activity_events
  DROP CONSTRAINT IF EXISTS user_activity_events_event_type_check;
ALTER TABLE public.user_activity_events
  ADD CONSTRAINT user_activity_events_event_type_check
  CHECK (event_type IN (
    'sign_in_succeeded',
    'checkout_started',
    'payment_cancelled',
    'booking_cancelled'
  ));
ALTER TABLE public.user_activity_events
  DROP CONSTRAINT IF EXISTS user_activity_event_details_check;
ALTER TABLE public.user_activity_events
  ADD CONSTRAINT user_activity_event_details_check
  CHECK (
    (event_type = 'sign_in_succeeded' AND booking_reference IS NULL AND amount_inr IS NULL)
    OR (
      event_type IN ('checkout_started', 'payment_cancelled', 'booking_cancelled')
      AND booking_reference IS NOT NULL
      AND length(booking_reference) BETWEEN 1 AND 64
      AND amount_inr IS NOT NULL
      AND amount_inr > 0
    )
  );

CREATE OR REPLACE FUNCTION public.create_booking_request(
  p_project_id UUID,
  p_screen_id UUID,
  p_slot_date DATE,
  p_slot_time TEXT,
  p_duration_seconds INTEGER,
  p_consent_accepted BOOLEAN
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
  v_base_price INTEGER;
  v_max_duration INTEGER;
  v_reference TEXT;
  v_base_amount INTEGER;
  v_gst_amount INTEGER;
  v_booking public.bookings;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = '42501';
  END IF;
  IF p_consent_accepted IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Booking consent is required'
      USING ERRCODE = '22023';
  END IF;
  IF p_slot_date IS NULL OR p_slot_date <= CURRENT_DATE THEN
    RAISE EXCEPTION 'Choose a future booking date'
      USING ERRCODE = '22023';
  END IF;
  IF p_slot_time IS NULL OR length(trim(p_slot_time)) NOT BETWEEN 2 AND 64 THEN
    RAISE EXCEPTION 'Enter a preferred time slot'
      USING ERRCODE = '22023';
  END IF;
  IF p_duration_seconds NOT IN (30, 60, 120) THEN
    RAISE EXCEPTION 'Unsupported campaign duration'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.surprise_projects
    WHERE id = p_project_id AND user_id = v_user_id AND status = 'ready'
  ) THEN
    RAISE EXCEPTION 'A saved, ready project owned by this account is required'
      USING ERRCODE = '42501';
  END IF;
  SELECT screens.base_price_inr, screens.max_duration_seconds
    INTO v_base_price, v_max_duration
  FROM public.screens
  JOIN public.venues ON venues.id = screens.venue_id
  WHERE screens.id = p_screen_id
    AND screens.is_active = TRUE
    AND venues.is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected screen is not available'
      USING ERRCODE = 'P0002';
  END IF;
  IF p_duration_seconds > v_max_duration THEN
    RAISE EXCEPTION 'The selected screen does not support this duration'
      USING ERRCODE = '22023';
  END IF;

  v_base_amount := CASE p_duration_seconds
    WHEN 30 THEN round(v_base_price * 0.75)::INTEGER
    WHEN 120 THEN round(v_base_price * 1.5)::INTEGER
    ELSE v_base_price
  END;
  v_gst_amount := round(v_base_amount * 0.18)::INTEGER;
  v_reference := 'SRP-' || to_char(CURRENT_DATE, 'YYYY') || '-' ||
    upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 10));

  INSERT INTO public.bookings (
    booking_reference,
    user_id,
    project_id,
    venue_id,
    screen_id,
    slot_date,
    slot_time,
    campaign_duration_seconds,
    base_amount_inr,
    gst_amount_inr,
    total_amount_inr,
    status,
    consent_accepted
  )
  SELECT
    v_reference,
    v_user_id,
    p_project_id,
    venues.id,
    screens.id,
    p_slot_date,
    trim(p_slot_time),
    p_duration_seconds,
    v_base_amount,
    v_gst_amount,
    v_base_amount + v_gst_amount,
    'Awaiting Venue Confirmation',
    TRUE
  FROM public.screens
  JOIN public.venues ON venues.id = screens.venue_id
  WHERE screens.id = p_screen_id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_booking_request(p_booking_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
  v_booking public.bookings;
  v_payment_status TEXT;
  v_user_email TEXT;
  v_full_name TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT bookings.*
    INTO v_booking
  FROM public.bookings
  WHERE bookings.id = p_booking_id
    AND bookings.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking was not found'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_booking.status IN ('Confirmed', 'Scheduled', 'Completed', 'Rejected', 'Cancelled') THEN
    RAISE EXCEPTION 'This booking can no longer be cancelled online'
      USING ERRCODE = '42501';
  END IF;

  SELECT payments.status
    INTO v_payment_status
  FROM public.payments
  WHERE payments.booking_id = p_booking_id
  ORDER BY payments.created_at DESC
  LIMIT 1;

  IF v_payment_status IN ('authorized', 'captured') THEN
    RAISE EXCEPTION 'A paid booking requires support-assisted cancellation and refund review'
      USING ERRCODE = '42501';
  END IF;
  IF v_payment_status = 'created' THEN
    RAISE EXCEPTION 'Close or finish the active payment checkout before cancelling'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.bookings
    SET status = 'Cancelled'
  WHERE id = p_booking_id;

  SELECT auth_users.email, profiles.full_name
    INTO v_user_email, v_full_name
  FROM auth.users AS auth_users
  LEFT JOIN public.profiles AS profiles ON profiles.id = auth_users.id
  WHERE auth_users.id = v_user_id;

  INSERT INTO public.user_activity_events (
    user_id, user_email, full_name, event_type, booking_reference, amount_inr
  )
  VALUES (
    v_user_id, COALESCE(v_user_email, ''), v_full_name, 'booking_cancelled',
    v_booking.booking_reference, v_booking.total_amount_inr
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_razorpay_order(
  p_booking_id UUID,
  p_razorpay_order_id TEXT
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
  v_booking public.bookings;
  v_payment public.payments;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = '42501';
  END IF;
  IF p_razorpay_order_id IS NULL OR length(p_razorpay_order_id) NOT BETWEEN 1 AND 128 THEN
    RAISE EXCEPTION 'Invalid payment order'
      USING ERRCODE = '22023';
  END IF;

  SELECT bookings.*
    INTO v_booking
  FROM public.bookings
  WHERE bookings.id = p_booking_id
    AND bookings.user_id = v_user_id
    AND bookings.status = 'Payment Pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking is not eligible for payment'
      USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.venue_confirmations
    WHERE venue_confirmations.booking_id = p_booking_id
      AND venue_confirmations.confirmation_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Venue availability must be confirmed before payment'
      USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.payments
    WHERE booking_id = p_booking_id
      AND status IN ('created', 'authorized', 'captured')
  ) THEN
    RAISE EXCEPTION 'This booking already has an active or completed payment'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.payments (
    booking_id,
    user_id,
    razorpay_order_id,
    amount_inr,
    status,
    receipt_number
  )
  VALUES (
    p_booking_id,
    v_user_id,
    p_razorpay_order_id,
    v_booking.total_amount_inr,
    'created',
    v_booking.booking_reference || '-' ||
      upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 8))
  )
  RETURNING * INTO v_payment;

  RETURN v_payment;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_razorpay_payment(
  p_payment_id UUID,
  p_razorpay_payment_id TEXT,
  p_razorpay_signature TEXT
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
  v_payment public.payments;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = '42501';
  END IF;
  IF p_razorpay_payment_id IS NULL OR length(p_razorpay_payment_id) > 128
    OR p_razorpay_signature IS NULL OR length(p_razorpay_signature) > 256 THEN
    RAISE EXCEPTION 'Invalid payment verification details'
      USING ERRCODE = '22023';
  END IF;

  SELECT payments.*
    INTO v_payment
  FROM public.payments
  WHERE payments.id = p_payment_id
    AND payments.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment record was not found'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_payment.status = 'captured'
    AND v_payment.razorpay_payment_id = p_razorpay_payment_id THEN
    RETURN v_payment;
  END IF;
  IF v_payment.status <> 'created' OR v_payment.razorpay_order_id IS NULL THEN
    RAISE EXCEPTION 'Payment is not awaiting verification'
      USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.bookings
    JOIN public.venue_confirmations
      ON venue_confirmations.booking_id = bookings.id
    WHERE bookings.id = v_payment.booking_id
      AND bookings.status = 'Payment Pending'
      AND venue_confirmations.confirmation_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Confirmed venue availability is required'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.payments
    SET razorpay_payment_id = p_razorpay_payment_id,
        razorpay_signature = p_razorpay_signature,
        status = 'captured'
  WHERE id = p_payment_id
  RETURNING * INTO v_payment;

  UPDATE public.bookings
    SET status = 'Confirmed'
  WHERE id = v_payment.booking_id;

  RETURN v_payment;
END;
$$;

CREATE OR REPLACE FUNCTION public.fail_razorpay_order(p_razorpay_order_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.payments
    SET status = 'failed'
  WHERE razorpay_order_id = p_razorpay_order_id
    AND user_id = v_user_id
    AND status = 'created';
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_booking_status(
  p_booking_id UUID,
  p_status TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_demo BOOLEAN;
  v_current_status TEXT;
  v_venue_id UUID;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('Awaiting Venue Confirmation', 'Payment Pending', 'Rejected', 'Completed') THEN
    RAISE EXCEPTION 'Unsupported booking status'
      USING ERRCODE = '22023';
  END IF;

  SELECT venues.is_demo, bookings.status, bookings.venue_id
    INTO v_is_demo, v_current_status, v_venue_id
  FROM public.bookings
  JOIN public.venues ON venues.id = bookings.venue_id
  WHERE bookings.id = p_booking_id
  FOR UPDATE OF bookings;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking was not found'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_current_status IN ('Confirmed', 'Scheduled', 'Completed')
    AND p_status NOT IN ('Completed') THEN
    RAISE EXCEPTION 'This booking has already advanced and cannot be changed to that status'
      USING ERRCODE = '42501';
  END IF;
  IF p_status = 'Payment Pending' AND v_is_demo THEN
    RAISE EXCEPTION 'Sample listings cannot be approved for paid production bookings'
      USING ERRCODE = '42501';
  END IF;
  IF p_status = 'Payment Pending' THEN
    UPDATE public.venue_confirmations
      SET confirmed_by = (SELECT auth.uid())::TEXT,
          confirmation_status = 'approved',
          confirmed_at = NOW()
    WHERE booking_id = p_booking_id;
    IF NOT FOUND THEN
      INSERT INTO public.venue_confirmations (
        booking_id, venue_id, confirmed_by, confirmation_status, confirmed_at
      )
      VALUES (p_booking_id, v_venue_id, (SELECT auth.uid())::TEXT, 'approved', NOW());
    END IF;
  END IF;

  UPDATE public.bookings
    SET status = p_status
  WHERE id = p_booking_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_booking_request(UUID, UUID, DATE, TEXT, INTEGER, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_request(UUID, UUID, DATE, TEXT, INTEGER, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.cancel_booking_request(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_booking_request(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.record_razorpay_order(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_razorpay_order(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.confirm_razorpay_payment(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_razorpay_payment(UUID, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.fail_razorpay_order(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fail_razorpay_order(TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_set_booking_status(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_booking_status(UUID, TEXT) TO authenticated;

COMMIT;
