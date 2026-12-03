BEGIN;

ALTER TABLE public.surprise_categories
  ADD COLUMN IF NOT EXISTS tag TEXT NOT NULL DEFAULT '';

ALTER TABLE public.templates
  ADD COLUMN IF NOT EXISTS accent_gradient TEXT NOT NULL DEFAULT 'from-purple-500 via-indigo-600 to-blue-600',
  ADD COLUMN IF NOT EXISTS badge_color TEXT NOT NULL DEFAULT 'text-purple-300 border-purple-500/40 bg-purple-500/10';

CREATE UNIQUE INDEX IF NOT EXISTS idx_screens_venue_name
  ON public.screens(venue_id, name);

ALTER TABLE public.surprise_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venue_confirmations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read active categories" ON public.surprise_categories;
CREATE POLICY "Public read active categories" ON public.surprise_categories
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read active templates" ON public.templates;
CREATE POLICY "Public read active templates" ON public.templates
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read featured reviews" ON public.reviews;
CREATE POLICY "Public read featured reviews" ON public.reviews
  FOR SELECT USING (is_featured = TRUE);

DROP POLICY IF EXISTS "Customers read own venue confirmations" ON public.venue_confirmations;
CREATE POLICY "Customers read own venue confirmations" ON public.venue_confirmations
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.bookings
      WHERE bookings.id = venue_confirmations.booking_id
        AND (bookings.user_id = (SELECT auth.uid()) OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Admins manage venue confirmations" ON public.venue_confirmations;
CREATE POLICY "Admins manage venue confirmations" ON public.venue_confirmations
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT ON public.surprise_categories, public.templates, public.reviews TO anon, authenticated;

INSERT INTO storage.buckets (id, name, public)
VALUES ('surprise-media', 'surprise-media', FALSE)
ON CONFLICT (id) DO UPDATE SET public = FALSE;

DROP POLICY IF EXISTS "Users access own surprise media objects" ON storage.objects;
CREATE POLICY "Users access own surprise media objects" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'surprise-media' AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT);

DROP POLICY IF EXISTS "Users upload own surprise media objects" ON storage.objects;
CREATE POLICY "Users upload own surprise media objects" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'surprise-media' AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT);

DROP POLICY IF EXISTS "Users delete own surprise media objects" ON storage.objects;
CREATE POLICY "Users delete own surprise media objects" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'surprise-media' AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT);

INSERT INTO public.venues
  (slug, name, category, city, area, address, description, image_url, is_demo, is_active, rating)
VALUES
  ('orion-luxe-cinema-bengaluru', 'Orion Luxe Cinema (Demo Venue)', 'cinema', 'Bengaluru', 'Rajajinagar', 'Dr. Rajkumar Road, Rajajinagar, Bengaluru 560055', 'Flagship 4K Laser auditorium with Dolby Atmos sound. Ideal for pre-show birthday tributes and private proposal screenings.', 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1000&q=80', TRUE, TRUE, 4.9),
  ('jubilee-atrium-mall-hyderabad', 'Jubilee Grand Atrium Mall (Demo Venue)', 'mall', 'Hyderabad', 'Jubilee Hills', 'Road No. 36, Jubilee Hills, Hyderabad 500033', '3-storey curved indoor LED atrium wall overlooking the luxury dining court. High footfall and crystal-clear daylight brightness.', 'https://images.unsplash.com/photo-1519567241046-7f570eee3ce6?auto=format&fit=crop&w=1000&q=80', TRUE, TRUE, 4.8),
  ('bandra-premiere-plex-mumbai', 'Bandra Premiere Plex (Demo Venue)', 'cinema', 'Mumbai', 'Bandra West', 'Linking Road, Bandra West, Mumbai 400050', 'Boutique luxury multiplex in the heart of Bandra. Popular for celebrity-style birthday reels and romantic proposals.', 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1000&q=80', TRUE, TRUE, 4.9),
  ('connaught-digital-plaza-delhi', 'Connaught Digital Plaza (Demo Venue)', 'billboard', 'Delhi', 'Connaught Place', 'Outer Circle, Connaught Place, New Delhi 110001', 'Iconic outdoor high-luminance 4K LED billboard in central Delhi for grand public birthday and achievement shoutouts.', 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80', TRUE, TRUE, 4.7),
  ('marina-skywalk-screens-chennai', 'Marina Skywalk Mall & Cinema (Demo Venue)', 'mall', 'Chennai', 'Nungambakkam', 'Khader Nawaz Khan Road, Nungambakkam, Chennai 600006', 'Upscale lifestyle mall featuring a panoramic concourse LED screen perfect for family celebrations and anniversaries.', 'https://images.unsplash.com/photo-1567449303078-57ad995bd329?auto=format&fit=crop&w=1000&q=80', TRUE, TRUE, 4.8),
  ('koregaon-event-arena-pune', 'Koregaon Event Display Arena (Demo Venue)', 'event_screen', 'Other Indian cities', 'Koregaon Park, Pune', 'Lane 7, Koregaon Park, Pune 411001', 'Open-air luxury courtyard with a dedicated 16:9 event LED stage for private gatherings, proposals, and milestone parties.', 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1000&q=80', TRUE, TRUE, 4.7)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  city = EXCLUDED.city,
  area = EXCLUDED.area,
  address = EXCLUDED.address,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  is_demo = EXCLUDED.is_demo,
  is_active = EXCLUDED.is_active,
  rating = EXCLUDED.rating;

INSERT INTO public.screens
  (venue_id, name, dimensions, aspect_ratio, supported_formats, max_duration_seconds, base_price_inr, seat_capacity, is_active)
SELECT v.id, s.name, s.dimensions, s.aspect_ratio, s.supported_formats, s.max_duration_seconds, s.base_price_inr, s.seat_capacity, TRUE
FROM (VALUES
  ('orion-luxe-cinema-bengaluru', 'Audi 1 – Grand Laser', '46 ft x 24 ft (4K Laser)', '16:9', ARRAY['MP4','MOV','JPG','PNG']::TEXT[], 120, 7999, 280),
  ('orion-luxe-cinema-bengaluru', 'Audi 4 – Gold Lounge', '32 ft x 18 ft (2K Digital)', '16:9', ARRAY['MP4','JPG','PNG']::TEXT[], 90, 5499, 96),
  ('jubilee-atrium-mall-hyderabad', 'Central Atrium Mega LED', '36 ft x 20 ft (P2.5 Fine Pitch LED)', '16:9', ARRAY['MP4','PNG','JPG']::TEXT[], 120, 6499, NULL),
  ('bandra-premiere-plex-mumbai', 'Premiere Screen 1', '44 ft x 23 ft (4K RGB Laser)', '16:9', ARRAY['MP4','MOV','JPG','PNG']::TEXT[], 120, 9999, 240),
  ('connaught-digital-plaza-delhi', 'CP Promenade LED Wall', '50 ft x 28 ft (Outdoor 4K LED)', '16:9', ARRAY['MP4','JPG','PNG']::TEXT[], 60, 8499, NULL),
  ('marina-skywalk-screens-chennai', 'Skywalk Concourse LED', '30 ft x 17 ft (Indoor HD LED)', '16:9', ARRAY['MP4','JPG','PNG']::TEXT[], 90, 5999, NULL),
  ('koregaon-event-arena-pune', 'Courtyard Stage LED', '28 ft x 16 ft (Event LED)', '16:9', ARRAY['MP4','MOV','JPG','PNG']::TEXT[], 120, 4999, NULL)
) AS s(venue_slug, name, dimensions, aspect_ratio, supported_formats, max_duration_seconds, base_price_inr, seat_capacity)
JOIN public.venues AS v ON v.slug = s.venue_slug
ON CONFLICT (venue_id, name) DO UPDATE SET
  dimensions = EXCLUDED.dimensions,
  aspect_ratio = EXCLUDED.aspect_ratio,
  supported_formats = EXCLUDED.supported_formats,
  max_duration_seconds = EXCLUDED.max_duration_seconds,
  base_price_inr = EXCLUDED.base_price_inr,
  seat_capacity = EXCLUDED.seat_capacity,
  is_active = TRUE;

INSERT INTO public.surprise_categories (slug, name, description, image_url, tag, sort_order, is_active)
VALUES
  ('birthday-surprise', 'Birthday Surprise', 'Light up a 40-foot cinema screen or mall atrium with birthday wishes, throwback photos, and a custom tribute video.', 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=80', 'Most Popular', 1, TRUE),
  ('anniversary-surprise', 'Anniversary Surprise', 'Relive your favourite milestones together on the big screen with cinematic transitions and heartfelt notes.', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=900&q=80', 'Romantic', 2, TRUE),
  ('romantic-proposal', 'Romantic Proposal', 'Pop the question before the movie starts or in a luxury mall lounge with a custom proposal reel.', 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=900&q=80', 'Signature', 3, TRUE),
  ('valentines-day', 'Valentine''s Day', 'Turn date night into a private premiere with a romantic montage on select theatre and mall screens.', 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=900&q=80', 'Seasonal', 4, TRUE),
  ('best-friend-surprise', 'Best Friend Surprise', 'Celebrate your ride-or-die with inside jokes, road-trip clips, and larger-than-life appreciation.', 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=80', 'Fun', 5, TRUE),
  ('parents-appreciation', 'Parents'' Appreciation', 'Honour Mom & Dad''s sacrifices and golden memories with a touching family tribute on the big screen.', 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=80', 'Heartfelt', 6, TRUE),
  ('family-celebration', 'Family Celebration', 'Bring the whole family together for reunions, baby showers, or milestone moments in grand style.', 'https://images.unsplash.com/photo-1542037104857-ffbb0b9155fb?auto=format&fit=crop&w=900&q=80', 'Group', 7, TRUE),
  ('wedding-anniversary', 'Wedding Anniversary', 'Celebrate milestone anniversaries with a luxury golden-lit cinema screen dedication.', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80', 'Luxury', 8, TRUE),
  ('achievement-celebration', 'Achievement Celebration', 'Applause-worthy big screen shoutouts for graduations, promotions, awards, and personal victories.', 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=80', 'Milestone', 9, TRUE),
  ('custom-surprise', 'Custom Surprise', 'Design your own unique big-screen moment—apologies, welcome-home tributes, or creative announcements.', 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80', 'Flexible', 10, TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  tag = EXCLUDED.tag,
  sort_order = EXCLUDED.sort_order,
  is_active = TRUE;

INSERT INTO public.templates
  (slug, name, description, accent_color, accent_gradient, badge_color, animation_style, is_active)
VALUES
  ('romantic', 'Romantic', 'Soft rose-gold vignettes, slow-dissolve transitions, and warm spotlight typography.', '#f43f5e', 'from-rose-500 via-purple-600 to-indigo-700', 'text-rose-300 border-rose-500/40 bg-rose-500/10', 'slow-zoom', TRUE),
  ('cinematic', 'Cinematic', 'Anamorphic letterbox bars, gold-foil title cards, and dramatic film-premiere pacing.', '#f59e0b', 'from-amber-400 via-purple-600 to-blue-600', 'text-amber-300 border-amber-500/40 bg-amber-500/10', 'cinema-pan', TRUE),
  ('birthday-celebration', 'Birthday Celebration', 'Vibrant electric-blue & gold confetti accents with upbeat celebratory reveals.', '#3b82f6', 'from-blue-500 via-violet-500 to-amber-400', 'text-blue-300 border-blue-500/40 bg-blue-500/10', 'celebration-pop', TRUE),
  ('emotional-memories', 'Emotional Memories', 'Warm film grain, gentle Ken Burns motion, and timeless serif captions.', '#fbbf24', 'from-amber-300 via-rose-500 to-slate-900', 'text-amber-200 border-amber-400/40 bg-amber-400/10', 'gentle-fade', TRUE),
  ('family-memories', 'Family Memories', 'Split-frame collage layouts with warm gold borders for multi-generation tributes.', '#34d399', 'from-emerald-400 via-teal-500 to-blue-600', 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10', 'warm-slide', TRUE),
  ('friendship-story', 'Friendship Story', 'Dynamic neon-purple cuts, bold captions, and energetic storyboard pacing.', '#a855f7', 'from-purple-500 via-fuchsia-500 to-cyan-400', 'text-purple-300 border-purple-500/40 bg-purple-500/10', 'dynamic-cut', TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  accent_color = EXCLUDED.accent_color,
  accent_gradient = EXCLUDED.accent_gradient,
  badge_color = EXCLUDED.badge_color,
  animation_style = EXCLUDED.animation_style,
  is_active = TRUE;

INSERT INTO public.reviews (author_name, city, occasion, rating, comment, is_featured)
SELECT seed.author_name, seed.city, seed.occasion, seed.rating, seed.comment, FALSE
FROM (VALUES
  ('Aarav Mehta', 'Bengaluru', 'Romantic Proposal', 5, 'Seeing our journey play on a cinema screen before the movie made the moment unforgettable.'),
  ('Sneha Reddy', 'Hyderabad', 'Parents'' Anniversary', 5, 'A family tribute on a large display made a milestone celebration feel special.'),
  ('Rohan Kapoor', 'Mumbai', 'Best Friend''s Birthday', 5, 'The preview studio made it easy to put together a personal celebration.')
) AS seed(author_name, city, occasion, rating, comment)
WHERE NOT EXISTS (
  SELECT 1 FROM public.reviews AS existing
  WHERE existing.author_name = seed.author_name
    AND existing.occasion = seed.occasion
);

COMMIT;
