-- Theatre-owner booking workflow, slot conflict prevention, notifications, and audit history
BEGIN;

-- 1. Expand booking status constraint to support full timeline
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (status IN (
    'Draft',
    'Submitted',
    'Under Review',
    'Pending Review',
    'Awaiting Venue Confirmation',
    'Venue Approved',
    'Payment Pending',
    'Confirmed',
    'Scheduled',
    'Completed',
    'Rejected',
    'Cancelled'
  ));

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS venue_decision_note TEXT,
  ADD COLUMN IF NOT EXISTS venue_decided_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS venue_decided_at TIMESTAMPTZ;

-- Prevent duplicate or overlapping active bookings on the same screen, date, and slot
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_unique_active_slot
  ON public.bookings(screen_id, slot_date, slot_time)
  WHERE status NOT IN ('Draft', 'Rejected', 'Cancelled');

-- Allow venue partners to view bookings for their own venues
DROP POLICY IF EXISTS "Venue owners view their venue bookings" ON public.bookings;
CREATE POLICY "Venue owners view their venue bookings"
  ON public.bookings
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.venues
      WHERE venues.id = bookings.venue_id
        AND venues.owner_user_id = (SELECT auth.uid())
    )
  );

-- 2. Screen slot blocks table for theatre-owner calendar management
CREATE TABLE IF NOT EXISTS public.screen_slot_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  screen_id UUID NOT NULL REFERENCES public.screens(id) ON DELETE CASCADE,
  slot_date DATE NOT NULL,
  slot_time TEXT NOT NULL,
  reason TEXT,
  blocked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (screen_id, slot_date, slot_time)
);

CREATE INDEX IF NOT EXISTS idx_screen_slot_blocks_screen_date
  ON public.screen_slot_blocks(screen_id, slot_date);

ALTER TABLE public.screen_slot_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users view slot blocks"
  ON public.screen_slot_blocks
  FOR SELECT
  TO authenticated
  USING (TRUE);

CREATE POLICY "Venue owners and admins manage slot blocks"
  ON public.screen_slot_blocks
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.venues
      WHERE venues.id = screen_slot_blocks.venue_id
        AND venues.owner_user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.venues
      WHERE venues.id = screen_slot_blocks.venue_id
        AND venues.owner_user_id = (SELECT auth.uid())
    )
  );

-- 3. In-app notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system'
    CHECK (category IN ('booking', 'approval', 'slot', 'system')),
  link_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications(user_id, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users update own notifications"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Helper to mark one or all notifications as read
CREATE OR REPLACE FUNCTION public.mark_notifications_read(p_notification_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '42501';
  END IF;

  IF p_notification_id IS NULL THEN
    UPDATE public.notifications
    SET is_read = TRUE
    WHERE user_id = v_user_id AND is_read = FALSE;
  ELSE
    UPDATE public.notifications
    SET is_read = TRUE
    WHERE id = p_notification_id AND user_id = v_user_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_notifications_read(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_notifications_read(UUID) TO authenticated;

-- 4. Slot availability RPC (safe for customers without exposing PII)
CREATE OR REPLACE FUNCTION public.get_screen_slot_availability(
  p_screen_id UUID,
  p_slot_date DATE
)
RETURNS TABLE (
  slot_time TEXT,
  slot_state TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    b.slot_time,
    CASE
      WHEN b.status IN ('Confirmed', 'Scheduled', 'Completed') THEN 'confirmed'
      ELSE 'pending'
    END AS slot_state
  FROM public.bookings b
  WHERE b.screen_id = p_screen_id
    AND b.slot_date = p_slot_date
    AND b.status NOT IN ('Draft', 'Rejected', 'Cancelled')
  UNION ALL
  SELECT
    sb.slot_time,
    'blocked'::TEXT AS slot_state
  FROM public.screen_slot_blocks sb
  WHERE sb.screen_id = p_screen_id
    AND sb.slot_date = p_slot_date;
END;
$$;

REVOKE ALL ON FUNCTION public.get_screen_slot_availability(UUID, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_screen_slot_availability(UUID, DATE) TO authenticated;

-- 5. Update create_booking_request to prevent blocked/overlapping slots and notify owners/admins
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
  v_venue_id UUID;
  v_owner_id UUID;
  v_venue_name TEXT;
  v_base_price INTEGER;
  v_max_duration INTEGER;
  v_reference TEXT;
  v_base_amount INTEGER;
  v_gst_amount INTEGER;
  v_booking public.bookings;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '42501';
  END IF;
  IF p_consent_accepted IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Booking consent is required' USING ERRCODE = '22023';
  END IF;
  IF p_slot_date IS NULL OR p_slot_date <= CURRENT_DATE THEN
    RAISE EXCEPTION 'Choose a future booking date' USING ERRCODE = '22023';
  END IF;
  IF p_slot_time IS NULL OR length(trim(p_slot_time)) NOT BETWEEN 2 AND 64 THEN
    RAISE EXCEPTION 'Enter a preferred time slot' USING ERRCODE = '22023';
  END IF;
  IF p_duration_seconds NOT IN (30, 60, 120) THEN
    RAISE EXCEPTION 'Unsupported campaign duration' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.surprise_projects
    WHERE id = p_project_id AND user_id = v_user_id AND status = 'ready'
  ) THEN
    RAISE EXCEPTION 'A saved, ready project owned by this account is required' USING ERRCODE = '42501';
  END IF;

  SELECT screens.venue_id, venues.owner_user_id, venues.name, screens.base_price_inr, screens.max_duration_seconds
    INTO v_venue_id, v_owner_id, v_venue_name, v_base_price, v_max_duration
  FROM public.screens
  JOIN public.venues ON venues.id = screens.venue_id
  WHERE screens.id = p_screen_id
    AND screens.is_active = TRUE
    AND venues.is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected screen is not available' USING ERRCODE = 'P0002';
  END IF;
  IF p_duration_seconds > v_max_duration THEN
    RAISE EXCEPTION 'The selected screen does not support this duration' USING ERRCODE = '22023';
  END IF;

  -- Prevent booking a blocked slot
  IF EXISTS (
    SELECT 1 FROM public.screen_slot_blocks
    WHERE screen_id = p_screen_id
      AND slot_date = p_slot_date
      AND slot_time = trim(p_slot_time)
  ) THEN
    RAISE EXCEPTION 'This slot is blocked by the venue' USING ERRCODE = '23505';
  END IF;

  -- Prevent overlapping/duplicate active slot booking
  IF EXISTS (
    SELECT 1 FROM public.bookings
    WHERE screen_id = p_screen_id
      AND slot_date = p_slot_date
      AND slot_time = trim(p_slot_time)
      AND status NOT IN ('Draft', 'Rejected', 'Cancelled')
  ) THEN
    RAISE EXCEPTION 'This slot is already reserved. Please choose another time slot.' USING ERRCODE = '23505';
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
    consent_accepted,
    consent_accepted_at
  )
  VALUES (
    v_reference,
    v_user_id,
    p_project_id,
    v_venue_id,
    p_screen_id,
    p_slot_date,
    trim(p_slot_time),
    p_duration_seconds,
    v_base_amount,
    v_gst_amount,
    v_base_amount + v_gst_amount,
    'Submitted',
    TRUE,
    NOW()
  )
  RETURNING * INTO v_booking;

  UPDATE public.surprise_projects
  SET status = 'submitted'
  WHERE id = p_project_id AND user_id = v_user_id;

  -- Notify venue owner if linked
  IF v_owner_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, message, category, link_url)
    VALUES (
      v_owner_id,
      'New booking request',
      format('%s received a new slot request (%s on %s at %s).', v_venue_name, v_reference, p_slot_date, trim(p_slot_time)),
      'booking',
      '/theatre'
    );
  END IF;

  -- Notify admins
  INSERT INTO public.notifications (user_id, title, message, category, link_url)
  SELECT id, 'New booking submitted', format('Booking %s submitted for %s.', v_reference, v_venue_name), 'booking', '/admin#booking-records'
  FROM public.profiles
  WHERE role = 'admin';

  RETURN v_booking;
END;
$$;

-- 6. Theatre-owner booking approval/decline RPC
CREATE OR REPLACE FUNCTION public.theatre_owner_decide_booking(
  p_booking_id UUID,
  p_decision TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id UUID := (SELECT auth.uid());
  v_booking public.bookings;
  v_venue_owner UUID;
  v_venue_name TEXT;
  v_next_status TEXT;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approve', 'decline') THEN
    RAISE EXCEPTION 'Decision must be approve or decline' USING ERRCODE = '22023';
  END IF;

  SELECT b.*, v.owner_user_id, v.name
    INTO v_booking
  FROM public.bookings b
  JOIN public.venues v ON v.id = b.venue_id
  WHERE b.id = p_booking_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT owner_user_id, name INTO v_venue_owner, v_venue_name
  FROM public.venues WHERE id = v_booking.venue_id;

  IF v_venue_owner IS DISTINCT FROM v_actor_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the venue owner or an administrator can review this slot' USING ERRCODE = '42501';
  END IF;

  IF v_booking.status NOT IN ('Submitted', 'Under Review', 'Pending Review', 'Awaiting Venue Confirmation') THEN
    RAISE EXCEPTION 'This booking has already been processed' USING ERRCODE = '22023';
  END IF;

  IF p_decision = 'decline' AND length(trim(coalesce(p_note, ''))) < 3 THEN
    RAISE EXCEPTION 'Please provide a brief decline reason' USING ERRCODE = '22023';
  END IF;

  v_next_status := CASE WHEN p_decision = 'approve' THEN 'Venue Approved' ELSE 'Rejected' END;

  UPDATE public.bookings
  SET status = v_next_status,
      venue_decision_note = nullif(trim(coalesce(p_note, '')), ''),
      venue_decided_by = v_actor_id,
      venue_decided_at = NOW()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  -- Notify customer
  INSERT INTO public.notifications (user_id, title, message, category, link_url)
  VALUES (
    v_booking.user_id,
    CASE WHEN p_decision = 'approve' THEN 'Venue approved your slot' ELSE 'Venue declined your slot' END,
    CASE
      WHEN p_decision = 'approve' THEN format('%s approved booking %s for %s at %s.', v_venue_name, v_booking.booking_reference, v_booking.slot_date, v_booking.slot_time)
      ELSE format('%s declined booking %s: %s', v_venue_name, v_booking.booking_reference, trim(coalesce(p_note, '')))
    END,
    'booking',
    '/dashboard#booking-history'
  );

  -- Notify admins
  INSERT INTO public.notifications (user_id, title, message, category, link_url)
  SELECT id,
    format('Venue %s booking', CASE WHEN p_decision = 'approve' THEN 'approved' ELSE 'declined' END),
    format('%s %s booking %s.', v_venue_name, CASE WHEN p_decision = 'approve' THEN 'approved' ELSE 'declined' END, v_booking.booking_reference),
    'booking',
    '/admin#booking-records'
  FROM public.profiles
  WHERE role = 'admin';

  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.theatre_owner_decide_booking(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.theatre_owner_decide_booking(UUID, TEXT, TEXT) TO authenticated;

-- 7. Theatre-owner slot block/unblock RPC
CREATE OR REPLACE FUNCTION public.theatre_owner_toggle_slot_block(
  p_screen_id UUID,
  p_slot_date DATE,
  p_slot_time TEXT,
  p_block BOOLEAN,
  p_reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id UUID := (SELECT auth.uid());
  v_venue_id UUID;
  v_owner_id UUID;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '42501';
  END IF;

  SELECT s.venue_id, v.owner_user_id
    INTO v_venue_id, v_owner_id
  FROM public.screens s
  JOIN public.venues v ON v.id = s.venue_id
  WHERE s.id = p_screen_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Screen not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_owner_id IS DISTINCT FROM v_actor_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the venue owner or an administrator can manage slot blocks' USING ERRCODE = '42501';
  END IF;

  IF p_block THEN
    IF EXISTS (
      SELECT 1 FROM public.bookings
      WHERE screen_id = p_screen_id
        AND slot_date = p_slot_date
        AND slot_time = trim(p_slot_time)
        AND status IN ('Confirmed', 'Scheduled', 'Completed', 'Venue Approved', 'Payment Pending')
    ) THEN
      RAISE EXCEPTION 'Cannot block a slot with an approved or confirmed booking' USING ERRCODE = '23505';
    END IF;

    INSERT INTO public.screen_slot_blocks (venue_id, screen_id, slot_date, slot_time, reason, blocked_by)
    VALUES (v_venue_id, p_screen_id, p_slot_date, trim(p_slot_time), nullif(trim(coalesce(p_reason, '')), ''), v_actor_id)
    ON CONFLICT (screen_id, slot_date, slot_time) DO UPDATE
      SET reason = EXCLUDED.reason, blocked_by = EXCLUDED.blocked_by;
  ELSE
    DELETE FROM public.screen_slot_blocks
    WHERE screen_id = p_screen_id
      AND slot_date = p_slot_date
      AND slot_time = trim(p_slot_time);
  END IF;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.theatre_owner_toggle_slot_block(UUID, DATE, TEXT, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.theatre_owner_toggle_slot_block(UUID, DATE, TEXT, BOOLEAN, TEXT) TO authenticated;

-- 8. Expand admin_set_booking_status for the full timeline & customer notifications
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
  v_user_id UUID;
  v_reference TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN (
    'Under Review',
    'Awaiting Venue Confirmation',
    'Venue Approved',
    'Payment Pending',
    'Confirmed',
    'Rejected',
    'Completed'
  ) THEN
    RAISE EXCEPTION 'Unsupported booking status' USING ERRCODE = '22023';
  END IF;

  SELECT venues.is_demo, bookings.status, bookings.venue_id, bookings.user_id, bookings.booking_reference
    INTO v_is_demo, v_current_status, v_venue_id, v_user_id, v_reference
  FROM public.bookings
  JOIN public.venues ON venues.id = bookings.venue_id
  WHERE bookings.id = p_booking_id
  FOR UPDATE OF bookings;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking was not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_current_status IN ('Confirmed', 'Scheduled', 'Completed')
    AND p_status NOT IN ('Completed') THEN
    RAISE EXCEPTION 'This booking has already advanced and cannot be changed to that status' USING ERRCODE = '42501';
  END IF;
  IF p_status = 'Payment Pending' AND v_is_demo THEN
    RAISE EXCEPTION 'Sample listings cannot be approved for paid production bookings' USING ERRCODE = '42501';
  END IF;

  IF p_status IN ('Venue Approved', 'Payment Pending', 'Confirmed') THEN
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

  INSERT INTO public.notifications (user_id, title, message, category, link_url)
  VALUES (
    v_user_id,
    'Booking status updated',
    format('Booking %s is now %s.', v_reference, p_status),
    'booking',
    '/dashboard#booking-history'
  );
END;
$$;

COMMIT;
