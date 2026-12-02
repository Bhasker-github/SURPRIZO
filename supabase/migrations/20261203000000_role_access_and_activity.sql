BEGIN;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('customer', 'admin', 'network', 'venue_partner'));

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
  THEN
    IF (SELECT auth.uid()) IS NOT NULL
      AND NEW.id = (SELECT auth.uid())
    THEN
      RAISE EXCEPTION 'Users cannot change their own account role'
        USING ERRCODE = '42501';
    END IF;

    IF (SELECT auth.uid()) IS NOT NULL
      AND NOT public.is_admin()
    THEN
      RAISE EXCEPTION 'Only an administrator can change account roles'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_profile_role_escalation ON public.profiles;
CREATE TRIGGER prevent_profile_role_escalation
  BEFORE UPDATE OF role ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_role_escalation();

DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;
CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.user_activity_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  full_name TEXT,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('sign_in_succeeded', 'checkout_started', 'payment_cancelled')
  ),
  booking_reference TEXT,
  amount_inr INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT user_activity_event_details_check CHECK (
    (event_type = 'sign_in_succeeded' AND booking_reference IS NULL AND amount_inr IS NULL)
    OR (
      event_type IN ('checkout_started', 'payment_cancelled')
      AND booking_reference IS NOT NULL
      AND length(booking_reference) BETWEEN 1 AND 64
      AND amount_inr IS NOT NULL
      AND amount_inr > 0
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_user_activity_events_created_at
  ON public.user_activity_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_activity_events_user_id
  ON public.user_activity_events(user_id, created_at DESC);

ALTER TABLE public.user_activity_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.user_activity_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_user_activity(
  p_event_type TEXT,
  p_booking_reference TEXT,
  p_amount_inr INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
  v_user_email TEXT;
  v_full_name TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to record activity'
      USING ERRCODE = '42501';
  END IF;

  IF p_event_type NOT IN ('sign_in_succeeded', 'checkout_started', 'payment_cancelled') THEN
    RAISE EXCEPTION 'Unsupported activity event'
      USING ERRCODE = '22023';
  END IF;

  SELECT u.email, p.full_name
    INTO v_user_email, v_full_name
  FROM auth.users AS u
  LEFT JOIN public.profiles AS p ON p.id = u.id
  WHERE u.id = v_user_id;

  IF v_user_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated account profile was not found'
      USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.user_activity_events (
    user_id,
    user_email,
    full_name,
    event_type,
    booking_reference,
    amount_inr
  )
  VALUES (
    v_user_id,
    v_user_email,
    v_full_name,
    p_event_type,
    p_booking_reference,
    p_amount_inr
  );
END;
$$;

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
      AND profiles.role IN ('admin', 'network')
  ) THEN
    RAISE EXCEPTION 'Network or administrator access is required'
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

  IF p_role NOT IN ('customer', 'admin', 'network') THEN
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

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.prevent_profile_role_escalation() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.record_user_activity(TEXT, TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_user_activity(TEXT, TEXT, INTEGER) TO authenticated;

REVOKE ALL ON FUNCTION public.get_network_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_network_activity() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_set_user_role(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(UUID, TEXT) TO authenticated;

COMMIT;
