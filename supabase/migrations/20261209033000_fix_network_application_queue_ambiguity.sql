CREATE OR REPLACE FUNCTION public.get_network_venue_application_queue()
RETURNS TABLE (
  id UUID,
  business_name TEXT,
  venue_name TEXT,
  city TEXT,
  state TEXT,
  status TEXT,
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
      AND profiles.role IN ('network', 'admin')
  ) THEN
    RAISE EXCEPTION 'Network access is required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    application.id,
    application.business_name,
    application.venue_name,
    application.city,
    application.state,
    application.status,
    application.created_at
  FROM public.venue_partner_applications AS application
  ORDER BY application.created_at DESC
  LIMIT 100;
END;
$$;

REVOKE ALL ON FUNCTION public.get_network_venue_application_queue()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_network_venue_application_queue()
  TO authenticated;
