-- Preserve each approval decision for theatre-partner applications
BEGIN;

CREATE TABLE IF NOT EXISTS public.venue_partner_application_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.venue_partner_applications(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
  review_note TEXT,
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.venue_partner_application_reviews
  DROP CONSTRAINT IF EXISTS venue_partner_application_reviews_application_id_key;
DROP INDEX IF EXISTS public.venue_partner_application_reviews_application_id_key;
CREATE INDEX IF NOT EXISTS idx_venue_partner_application_reviews_reviewed_at
  ON public.venue_partner_application_reviews(reviewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_venue_partner_application_reviews_application_id
  ON public.venue_partner_application_reviews(application_id, reviewed_at DESC);

ALTER TABLE public.venue_partner_application_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Administrators view application approval history"
  ON public.venue_partner_application_reviews;
CREATE POLICY "Administrators view application approval history"
  ON public.venue_partner_application_reviews
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.venue_partner_application_reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.venue_partner_application_reviews TO authenticated;

-- Backfill decisions already stored by the existing application workflow.
INSERT INTO public.venue_partner_application_reviews (
  application_id, decision, review_note, reviewer_id, reviewed_at
)
SELECT
  application.id,
  application.status,
  application.review_note,
  application.reviewed_by,
  COALESCE(application.reviewed_at, application.updated_at)
FROM public.venue_partner_applications AS application
WHERE application.status IN ('approved', 'rejected')
  AND application.reviewed_at IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.venue_partner_application_reviews AS existing
    WHERE existing.application_id = application.id
      AND existing.reviewed_at = application.reviewed_at
      AND existing.decision = application.status
  );

CREATE OR REPLACE FUNCTION public.record_venue_partner_application_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IN ('approved', 'rejected')
    AND OLD.status IS DISTINCT FROM NEW.status
  THEN
    INSERT INTO public.venue_partner_application_reviews (
      application_id, decision, review_note, reviewer_id, reviewed_at
    )
    VALUES (
      NEW.id, NEW.status, NEW.review_note, NEW.reviewed_by, COALESCE(NEW.reviewed_at, NOW())
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS record_venue_partner_application_review
  ON public.venue_partner_applications;
CREATE TRIGGER record_venue_partner_application_review
  AFTER UPDATE OF status, review_note, reviewed_by, reviewed_at
  ON public.venue_partner_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.record_venue_partner_application_review();

CREATE OR REPLACE VIEW public.venue_partner_application_audit AS
SELECT
  review.id,
  review.application_id,
  application.venue_name,
  application.business_name,
  review.decision,
  review.review_note,
  review.reviewer_id,
  reviewer.email AS reviewer_email,
  reviewer.full_name AS reviewer_name,
  review.reviewed_at
FROM public.venue_partner_application_reviews AS review
JOIN public.venue_partner_applications AS application
  ON application.id = review.application_id
LEFT JOIN public.profiles AS reviewer
  ON reviewer.id = review.reviewer_id
WHERE public.is_admin();

REVOKE ALL ON public.venue_partner_application_audit FROM PUBLIC, anon;
GRANT SELECT ON public.venue_partner_application_audit TO authenticated;

COMMIT;
