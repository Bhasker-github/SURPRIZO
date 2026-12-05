BEGIN;

CREATE TABLE IF NOT EXISTS public.payment_order_rate_limits (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  window_started_at TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL CHECK (request_count > 0)
);

ALTER TABLE public.payment_order_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payment_order_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_payment_order_rate_limit()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
  v_allowed BOOLEAN;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.payment_order_rate_limits (user_id, window_started_at, request_count)
  VALUES (v_user_id, pg_catalog.now(), 1)
  ON CONFLICT (user_id) DO UPDATE
    SET window_started_at = CASE
          WHEN public.payment_order_rate_limits.window_started_at <=
            pg_catalog.now() - pg_catalog.make_interval(secs => 3600)
          THEN pg_catalog.now()
          ELSE public.payment_order_rate_limits.window_started_at
        END,
        request_count = CASE
          WHEN public.payment_order_rate_limits.window_started_at <=
            pg_catalog.now() - pg_catalog.make_interval(secs => 3600)
          THEN 1
          ELSE LEAST(public.payment_order_rate_limits.request_count + 1, 6)
        END
  RETURNING request_count <= 5 INTO v_allowed;

  RETURN v_allowed;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_payment_order_rate_limit() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_payment_order_rate_limit() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_network_activity()
RETURNS TABLE (
  id BIGINT,
  user_id UUID,
  user_email TEXT,
  full_name TEXT,
  event_type TEXT,
  booking_reference TEXT,
  amount_inr INTEGER,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE profiles.id = (SELECT auth.uid())
      AND profiles.role IN ('admin', 'network', 'venue_partner')
  ) THEN
    RAISE EXCEPTION 'Network, venue partner, or administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    e.id,
    e.user_id,
    e.user_email,
    e.full_name,
    e.event_type,
    e.booking_reference,
    e.amount_inr,
    e.created_at
  FROM public.user_activity_events AS e
  ORDER BY e.created_at DESC
  LIMIT 500;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(
  p_user_id UUID,
  p_role TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_current_role TEXT;
  v_admin_count BIGINT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  IF p_role NOT IN ('customer', 'admin', 'network', 'venue_partner') THEN
    RAISE EXCEPTION 'Unsupported account role'
      USING ERRCODE = '22023';
  END IF;

  IF p_user_id = (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Administrators cannot change their own role'
      USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(314159, 271828);

  SELECT role
    INTO v_current_role
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account profile was not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_current_role = 'admin' AND p_role <> 'admin' THEN
    SELECT count(*)
      INTO v_admin_count
    FROM public.profiles
    WHERE role = 'admin';

    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'The last administrator cannot be demoted'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  UPDATE public.profiles
    SET role = p_role
  WHERE id = p_user_id;
END;
$$;

COMMIT;
