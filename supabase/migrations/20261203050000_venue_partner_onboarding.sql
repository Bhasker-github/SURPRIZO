ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_venues_owner_user_id
  ON public.venues(owner_user_id);

CREATE TABLE IF NOT EXISTS public.venue_partner_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  legal_name TEXT NOT NULL,
  gstin TEXT,
  venue_name TEXT NOT NULL,
  address_line TEXT NOT NULL,
  area TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  owner_email TEXT NOT NULL,
  owner_phone TEXT NOT NULL,
  screen_details JSONB NOT NULL,
  document_paths TEXT[] NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'approved', 'rejected')),
  review_note TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT venue_partner_application_gstin_check
    CHECK (gstin IS NULL OR gstin ~ '^[A-Za-z0-9]{15}$')
);

CREATE INDEX IF NOT EXISTS idx_venue_partner_applications_user_created
  ON public.venue_partner_applications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_venue_partner_applications_status_created
  ON public.venue_partner_applications(status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_venue_partner_applications_one_active
  ON public.venue_partner_applications(user_id)
  WHERE status IN ('pending_review', 'approved');

ALTER TABLE public.venue_partner_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners and administrators view venue applications"
  ON public.venue_partner_applications
  FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

REVOKE INSERT, UPDATE, DELETE ON public.venue_partner_applications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.venue_partner_applications TO authenticated;

CREATE TRIGGER set_venue_partner_applications_updated_at
  BEFORE UPDATE ON public.venue_partner_applications
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'venue-application-documents',
  'venue-application-documents',
  FALSE,
  15728640,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
SET public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Owners upload their venue application documents"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'venue-application-documents'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    AND (storage.extension(name) IN ('pdf', 'jpg', 'jpeg', 'png'))
  );

CREATE POLICY "Owners and administrators read venue application documents"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'venue-application-documents'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
      OR public.is_admin()
    )
  );

CREATE POLICY "Owners remove their venue application documents"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'venue-application-documents'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    AND NOT EXISTS (
      SELECT 1
      FROM public.venue_partner_applications AS application
      WHERE application.user_id = (SELECT auth.uid())
        AND name = ANY(application.document_paths)
    )
  );

CREATE OR REPLACE FUNCTION public.submit_venue_partner_application(
  p_business_name TEXT,
  p_legal_name TEXT,
  p_gstin TEXT,
  p_venue_name TEXT,
  p_address_line TEXT,
  p_area TEXT,
  p_city TEXT,
  p_state TEXT,
  p_postal_code TEXT,
  p_owner_name TEXT,
  p_owner_email TEXT,
  p_owner_phone TEXT,
  p_screen_details JSONB,
  p_document_paths TEXT[]
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
  v_application_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sign-in is required to submit an application'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_user_id AND role = 'customer'
  ) THEN
    RAISE EXCEPTION 'Only customer accounts can submit a theatre application'
      USING ERRCODE = '42501';
  END IF;

  IF length(btrim(p_business_name)) NOT BETWEEN 2 AND 120
    OR length(btrim(p_legal_name)) NOT BETWEEN 2 AND 160
    OR length(btrim(p_venue_name)) NOT BETWEEN 2 AND 120
    OR length(btrim(p_address_line)) NOT BETWEEN 5 AND 240
    OR length(btrim(p_area)) NOT BETWEEN 2 AND 100
    OR length(btrim(p_city)) NOT BETWEEN 2 AND 80
    OR length(btrim(p_state)) NOT BETWEEN 2 AND 80
    OR btrim(p_postal_code) !~ '^[0-9A-Za-z -]{4,12}$'
    OR length(btrim(p_owner_name)) NOT BETWEEN 2 AND 120
    OR btrim(p_owner_email) !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
    OR btrim(p_owner_phone) !~ '^[+0-9() .-]{7,24}$'
    OR (NULLIF(btrim(p_gstin), '') IS NOT NULL AND btrim(p_gstin) !~* '^[A-Z0-9]{15}$')
  THEN
    RAISE EXCEPTION 'Please provide valid business, theatre, address, owner contact, and tax details'
      USING ERRCODE = '22023';
  END IF;

  IF COALESCE(jsonb_typeof(p_screen_details), '') <> 'array' THEN
    RAISE EXCEPTION 'Provide screen details as an array'
      USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(p_screen_details) NOT BETWEEN 1 AND 20
    OR EXISTS (
      SELECT 1
      FROM jsonb_array_elements(p_screen_details) AS screen(data)
      WHERE length(btrim(COALESCE(screen.data->>'name', ''))) NOT BETWEEN 2 AND 80
        OR length(btrim(COALESCE(screen.data->>'dimensions', ''))) NOT BETWEEN 2 AND 120
        OR COALESCE(screen.data->>'capacity', '') !~ '^[0-9]{1,6}$'
        OR COALESCE(screen.data->>'price', '') !~ '^[1-9][0-9]{0,8}$'
        OR CASE
          WHEN jsonb_typeof(screen.data->'formats') = 'array'
            THEN jsonb_array_length(screen.data->'formats') NOT BETWEEN 1 AND 8
          ELSE TRUE
        END
    )
  THEN
    RAISE EXCEPTION 'Provide valid details for each theatre screen'
      USING ERRCODE = '22023';
  END IF;

  IF COALESCE(cardinality(p_document_paths), 0) NOT BETWEEN 1 AND 5
    OR EXISTS (
      SELECT 1
      FROM unnest(p_document_paths) AS document_path(path)
      WHERE document_path.path !~ (
        '^' || v_user_id::TEXT || '/[A-Za-z0-9._-]{1,180}\.(pdf|jpg|jpeg|png)$'
      )
    )
  THEN
    RAISE EXCEPTION 'Upload between one and five valid business proof documents'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_document_paths) AS requested_path(path)
    WHERE NOT EXISTS (
      SELECT 1
      FROM storage.objects AS object
      WHERE object.bucket_id = 'venue-application-documents'
        AND object.name = requested_path.path
        AND (storage.foldername(object.name))[1] = v_user_id::TEXT
    )
  ) THEN
    RAISE EXCEPTION 'One or more proof documents could not be verified'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.venue_partner_applications (
    user_id, business_name, legal_name, gstin, venue_name, address_line,
    area, city, state, postal_code, owner_name, owner_email, owner_phone,
    screen_details, document_paths
  )
  VALUES (
    v_user_id, btrim(p_business_name), btrim(p_legal_name),
    NULLIF(upper(btrim(p_gstin)), ''), btrim(p_venue_name), btrim(p_address_line),
    btrim(p_area), btrim(p_city), btrim(p_state), btrim(p_postal_code),
    btrim(p_owner_name), lower(btrim(p_owner_email)), btrim(p_owner_phone),
    p_screen_details, p_document_paths
  )
  RETURNING id INTO v_application_id;

  RETURN v_application_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_venue_partner_application(
  p_application_id UUID,
  p_decision TEXT,
  p_review_note TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_application public.venue_partner_applications%ROWTYPE;
  v_venue_id UUID;
  v_screen JSONB;
  v_slug TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected'
      USING ERRCODE = '22023';
  END IF;

  IF length(COALESCE(p_review_note, '')) > 1000 THEN
    RAISE EXCEPTION 'Review notes must be 1000 characters or fewer'
      USING ERRCODE = '22023';
  END IF;
  IF p_decision = 'rejected' AND NULLIF(btrim(p_review_note), '') IS NULL THEN
    RAISE EXCEPTION 'Add a brief reason when rejecting an application'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_application
  FROM public.venue_partner_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND OR v_application.status <> 'pending_review' THEN
    RAISE EXCEPTION 'This application is no longer awaiting review'
      USING ERRCODE = '22023';
  END IF;

  IF p_decision = 'approved' THEN
    v_slug := trim(both '-' FROM regexp_replace(lower(v_application.venue_name), '[^a-z0-9]+', '-', 'g'));
    v_slug := COALESCE(NULLIF(v_slug, ''), 'theatre') || '-' || left(v_application.id::TEXT, 8);

    INSERT INTO public.venues (
      name, slug, category, city, area, address, description, image_url,
      is_demo, is_active, rating, owner_user_id
    )
    VALUES (
      v_application.venue_name, v_slug, 'cinema', v_application.city,
      v_application.area,
      concat_ws(', ', v_application.address_line, v_application.area, v_application.city,
                v_application.state, v_application.postal_code),
      'Partner-submitted theatre listing. Confirm current scheduling details with the venue.',
      '/venue-placeholder.svg', FALSE, TRUE, NULL, v_application.user_id
    )
    RETURNING id INTO v_venue_id;

    FOR v_screen IN
      SELECT screen.data FROM jsonb_array_elements(v_application.screen_details) AS screen(data)
    LOOP
      INSERT INTO public.screens (
        venue_id, name, dimensions, aspect_ratio, supported_formats,
        max_duration_seconds, base_price_inr, seat_capacity, is_active
      )
      VALUES (
        v_venue_id,
        btrim(v_screen->>'name'),
        btrim(v_screen->>'dimensions'),
        COALESCE(NULLIF(btrim(v_screen->>'aspectRatio'), ''), '16:9'),
        ARRAY(
          SELECT upper(btrim(item.format))
          FROM jsonb_array_elements_text(v_screen->'formats') AS item(format)
        ),
        LEAST(GREATEST(COALESCE((v_screen->>'maxDurationSeconds')::INTEGER, 120), 15), 600),
        (v_screen->>'price')::INTEGER,
        NULLIF(v_screen->>'capacity', '')::INTEGER,
        TRUE
      );
    END LOOP;

    UPDATE public.profiles
    SET role = 'venue_partner'
    WHERE id = v_application.user_id;
  END IF;

  UPDATE public.venue_partner_applications
  SET status = p_decision,
      review_note = NULLIF(btrim(p_review_note), ''),
      reviewed_by = (SELECT auth.uid()),
      reviewed_at = NOW(),
      venue_id = v_venue_id
  WHERE id = p_application_id;

  RETURN v_venue_id;
END;
$$;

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
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role IN ('network', 'admin')
  ) THEN
    RAISE EXCEPTION 'Network access is required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT application.id, application.business_name, application.venue_name,
         application.city, application.state, application.status, application.created_at
  FROM public.venue_partner_applications AS application
  ORDER BY application.created_at DESC
  LIMIT 100;
END;
$$;

DROP POLICY IF EXISTS "Owners and administrators read venue screens" ON public.screens;
CREATE POLICY "Owners and administrators read venue screens"
  ON public.screens
  FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.venues
      WHERE venues.id = screens.venue_id AND venues.owner_user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Venue owners read their venues"
  ON public.venues
  FOR SELECT
  USING (owner_user_id = (SELECT auth.uid()));

REVOKE ALL ON FUNCTION public.submit_venue_partner_application(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_venue_partner_application(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT[]
) TO authenticated;

REVOKE ALL ON FUNCTION public.review_venue_partner_application(UUID, TEXT, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_venue_partner_application(UUID, TEXT, TEXT)
  TO authenticated;

REVOKE ALL ON FUNCTION public.get_network_venue_application_queue()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_network_venue_application_queue()
  TO authenticated;
