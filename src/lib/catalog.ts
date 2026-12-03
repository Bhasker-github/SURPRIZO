import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type {
  PresentationTemplate,
  SurpriseCategory,
  Venue,
} from "@/lib/types";

type CatalogClient = SupabaseClient;

export interface CustomerReview {
  id: string;
  author: string;
  city: string;
  occasion: string;
  rating: number;
  comment: string;
}

export async function fetchCategories(client: CatalogClient = createClient()) {
  const { data, error } = await client
    .from("surprise_categories")
    .select("slug, name, description, image_url, tag")
    .eq("is_active", true)
    .order("sort_order");

  if (error) throw new Error(`Unable to load surprise categories: ${error.message}`);
  return (data || []).map((item): SurpriseCategory => ({
    slug: item.slug,
    name: item.name,
    description: item.description,
    imageUrl: item.image_url,
    tag: item.tag,
  }));
}

export async function fetchTemplates(client: CatalogClient = createClient()) {
  const { data, error } = await client
    .from("templates")
    .select("slug, name, description, accent_gradient, badge_color, animation_style")
    .eq("is_active", true)
    .order("name");

  if (error) throw new Error(`Unable to load presentation templates: ${error.message}`);
  return (data || []).map((item): PresentationTemplate => ({
    slug: item.slug,
    name: item.name,
    description: item.description,
    accentGradient: item.accent_gradient,
    badgeColor: item.badge_color,
    animationStyle: item.animation_style,
  }));
}

export async function fetchVenues(client: CatalogClient = createClient()) {
  const { data, error } = await client
    .from("venues")
    .select(
      "id, slug, name, category, city, area, address, description, image_url, is_demo, rating, screens!inner(id, venue_id, name, dimensions, aspect_ratio, supported_formats, max_duration_seconds, base_price_inr, seat_capacity)"
    )
    .eq("is_active", true)
    .eq("screens.is_active", true)
    .order("name");

  if (error) throw new Error(`Unable to load venues: ${error.message}`);
  return (data || []).map((item): Venue => ({
    id: item.id,
    slug: item.slug,
    name: item.name,
    category: item.category,
    city: item.city,
    area: item.area,
    address: item.address,
    description: item.description,
    imageUrl: item.image_url,
    isDemo: item.is_demo,
    rating: Number(item.rating),
    availableSlots: [],
    screens: (item.screens || []).map((screen) => ({
      id: screen.id,
      venueId: screen.venue_id,
      name: screen.name,
      dimensions: screen.dimensions,
      aspectRatio: screen.aspect_ratio,
      supportedFormats: screen.supported_formats,
      maxDurationSeconds: screen.max_duration_seconds,
      basePriceInr: screen.base_price_inr,
      seatCapacity: screen.seat_capacity || undefined,
    })),
  }));
}

export async function fetchFeaturedReviews(client: CatalogClient = createClient()) {
  const { data, error } = await client
    .from("reviews")
    .select("id, author_name, city, occasion, rating, comment")
    .eq("is_featured", true)
    .order("created_at", { ascending: false })
    .limit(6);

  if (error) throw new Error(`Unable to load customer reviews: ${error.message}`);
  return (data || []).map((item): CustomerReview => ({
    id: item.id,
    author: item.author_name,
    city: item.city,
    occasion: item.occasion,
    rating: item.rating,
    comment: item.comment,
  }));
}

export async function fetchVenueById(id: string, client: CatalogClient = createClient()) {
  const venues = await fetchVenues(client);
  return venues.find((venue) => venue.id === id || venue.slug === id) || null;
}
