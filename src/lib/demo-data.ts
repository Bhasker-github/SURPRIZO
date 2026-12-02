import {
  BookingRecord,
  PresentationTemplate,
  SurpriseCategory,
  Venue,
} from "./types";

export const SURPRISE_CATEGORIES: SurpriseCategory[] = [
  {
    slug: "birthday-surprise",
    name: "Birthday Surprise",
    description:
      "Light up a 40-foot cinema screen or mall atrium with birthday wishes, throwback photos, and a custom tribute video.",
    imageUrl:
      "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=80",
    tag: "Most Popular",
  },
  {
    slug: "anniversary-surprise",
    name: "Anniversary Surprise",
    description:
      "Relive your favourite milestones together on the big screen with cinematic transitions and heartfelt notes.",
    imageUrl:
      "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=900&q=80",
    tag: "Romantic",
  },
  {
    slug: "romantic-proposal",
    name: "Romantic Proposal",
    description:
      "Pop the question before the movie starts or in a luxury mall lounge with a custom 'Will You Marry Me?' reel.",
    imageUrl:
      "https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=900&q=80",
    tag: "Signature",
  },
  {
    slug: "valentines-day",
    name: "Valentine's Day",
    description:
      "Turn date night into a private premiere with a romantic montage on select theatre and mall screens.",
    imageUrl:
      "https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=900&q=80",
    tag: "Seasonal",
  },
  {
    slug: "best-friend-surprise",
    name: "Best Friend Surprise",
    description:
      "Celebrate your ride-or-die with inside jokes, road-trip clips, and larger-than-life appreciation.",
    imageUrl:
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=80",
    tag: "Fun",
  },
  {
    slug: "parents-appreciation",
    name: "Parents' Appreciation",
    description:
      "Honour Mom & Dad's sacrifices and golden memories with a touching family tribute on the big screen.",
    imageUrl:
      "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=80",
    tag: "Heartfelt",
  },
  {
    slug: "family-celebration",
    name: "Family Celebration",
    description:
      "Bring the whole family together for reunions, baby showers, or milestone moments in grand style.",
    imageUrl:
      "https://images.unsplash.com/photo-1542037104857-ffbb0b9155fb?auto=format&fit=crop&w=900&q=80",
    tag: "Group",
  },
  {
    slug: "wedding-anniversary",
    name: "Wedding Anniversary",
    description:
      "Celebrate 1st, 25th, or 50th wedding anniversaries with a luxury golden-lit cinema screen dedication.",
    imageUrl:
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80",
    tag: "Luxury",
  },
  {
    slug: "achievement-celebration",
    name: "Achievement Celebration",
    description:
      "Applause-worthy big screen shoutouts for graduations, promotions, awards, and personal victories.",
    imageUrl:
      "https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=80",
    tag: "Milestone",
  },
  {
    slug: "custom-surprise",
    name: "Custom Surprise",
    description:
      "Design your own unique big-screen moment—apologies, welcome-home tributes, or creative announcements.",
    imageUrl:
      "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80",
    tag: "Flexible",
  },
];

export const PRESENTATION_TEMPLATES: PresentationTemplate[] = [
  {
    slug: "romantic",
    name: "Romantic",
    description: "Soft rose-gold vignettes, slow-dissolve transitions, and warm spotlight typography.",
    accentGradient: "from-rose-500 via-purple-600 to-indigo-700",
    badgeColor: "text-rose-300 border-rose-500/40 bg-rose-500/10",
    animationStyle: "slow-zoom",
  },
  {
    slug: "cinematic",
    name: "Cinematic",
    description: "Anamorphic letterbox bars, gold-foil title cards, and dramatic film-premiere pacing.",
    accentGradient: "from-amber-400 via-purple-600 to-blue-600",
    badgeColor: "text-amber-300 border-amber-500/40 bg-amber-500/10",
    animationStyle: "cinema-pan",
  },
  {
    slug: "birthday-celebration",
    name: "Birthday Celebration",
    description: "Vibrant electric-blue & gold confetti accents with upbeat celebratory reveals.",
    accentGradient: "from-blue-500 via-violet-500 to-amber-400",
    badgeColor: "text-blue-300 border-blue-500/40 bg-blue-500/10",
    animationStyle: "celebration-pop",
  },
  {
    slug: "emotional-memories",
    name: "Emotional Memories",
    description: "Warm film grain, gentle Ken Burns motion, and timeless serif captions.",
    accentGradient: "from-amber-300 via-rose-500 to-slate-900",
    badgeColor: "text-amber-200 border-amber-400/40 bg-amber-400/10",
    animationStyle: "gentle-fade",
  },
  {
    slug: "family-memories",
    name: "Family Memories",
    description: "Split-frame collage layouts with warm gold borders for multi-generation tributes.",
    accentGradient: "from-emerald-400 via-teal-500 to-blue-600",
    badgeColor: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10",
    animationStyle: "warm-slide",
  },
  {
    slug: "friendship-story",
    name: "Friendship Story",
    description: "Dynamic neon-purple cuts, bold captions, and energetic storyboard pacing.",
    accentGradient: "from-purple-500 via-fuchsia-500 to-cyan-400",
    badgeColor: "text-purple-300 border-purple-500/40 bg-purple-500/10",
    animationStyle: "dynamic-cut",
  },
];

export const DEMO_VENUES: Venue[] = [
  {
    id: "venue-blr-1",
    slug: "orion-luxe-cinema-bengaluru",
    name: "Orion Luxe Cinema (Demo Venue)",
    category: "cinema",
    city: "Bengaluru",
    area: "Rajajinagar",
    address: "Dr. Rajkumar Road, Rajajinagar, Bengaluru 560055",
    description:
      "Flagship 4K Laser auditorium with Dolby Atmos sound. Ideal for pre-show birthday tributes and private proposal screenings.",
    imageUrl:
      "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1000&q=80",
    isDemo: true,
    rating: 4.9,
    availableSlots: ["12:15 PM", "03:45 PM", "07:00 PM", "09:45 PM"],
    screens: [
      {
        id: "scr-blr-1",
        venueId: "venue-blr-1",
        name: "Audi 1 – Grand Laser",
        dimensions: "46 ft × 24 ft (4K Laser)",
        aspectRatio: "16:9",
        supportedFormats: ["MP4", "MOV", "JPG", "PNG"],
        maxDurationSeconds: 120,
        basePriceInr: 7999,
        seatCapacity: 280,
      },
      {
        id: "scr-blr-2",
        venueId: "venue-blr-1",
        name: "Audi 4 – Gold Lounge",
        dimensions: "32 ft × 18 ft (2K Digital)",
        aspectRatio: "16:9",
        supportedFormats: ["MP4", "JPG", "PNG"],
        maxDurationSeconds: 90,
        basePriceInr: 5499,
        seatCapacity: 96,
      },
    ],
  },
  {
    id: "venue-hyd-1",
    slug: "jubilee-atrium-mall-hyderabad",
    name: "Jubilee Grand Atrium Mall (Demo Venue)",
    category: "mall",
    city: "Hyderabad",
    area: "Jubilee Hills",
    address: "Road No. 36, Jubilee Hills, Hyderabad 500033",
    description:
      "3-storey curved indoor LED atrium wall overlooking the luxury dining court. High footfall and crystal-clear daylight brightness.",
    imageUrl:
      "https://images.unsplash.com/photo-1519567241046-7f570eee3ce6?auto=format&fit=crop&w=1000&q=80",
    isDemo: true,
    rating: 4.8,
    availableSlots: ["01:00 PM", "05:30 PM", "07:30 PM", "08:45 PM"],
    screens: [
      {
        id: "scr-hyd-1",
        venueId: "venue-hyd-1",
        name: "Central Atrium Mega LED",
        dimensions: "36 ft × 20 ft (P2.5 Fine Pitch LED)",
        aspectRatio: "16:9",
        supportedFormats: ["MP4", "PNG", "JPG"],
        maxDurationSeconds: 120,
        basePriceInr: 6499,
      },
    ],
  },
  {
    id: "venue-mum-1",
    slug: "bandra-premiere-plex-mumbai",
    name: "Bandra Premiere Plex (Demo Venue)",
    category: "cinema",
    city: "Mumbai",
    area: "Bandra West",
    address: "Linking Road, Bandra West, Mumbai 400050",
    description:
      "Boutique luxury multiplex in the heart of Bandra. Popular for celebrity-style birthday reels and romantic proposals.",
    imageUrl:
      "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1000&q=80",
    isDemo: true,
    rating: 4.9,
    availableSlots: ["11:30 AM", "04:00 PM", "07:15 PM", "10:15 PM"],
    screens: [
      {
        id: "scr-mum-1",
        venueId: "venue-mum-1",
        name: "Premiere Screen 1",
        dimensions: "44 ft × 23 ft (4K RGB Laser)",
        aspectRatio: "16:9",
        supportedFormats: ["MP4", "MOV", "JPG", "PNG"],
        maxDurationSeconds: 120,
        basePriceInr: 9999,
        seatCapacity: 240,
      },
    ],
  },
  {
    id: "venue-del-1",
    slug: "connaught-digital-plaza-delhi",
    name: "Connaught Digital Plaza (Demo Venue)",
    category: "billboard",
    city: "Delhi",
    area: "Connaught Place",
    address: "Outer Circle, Connaught Place, New Delhi 110001",
    description:
      "Iconic outdoor high-luminance 4K LED billboard in central Delhi for grand public birthday and achievement shoutouts.",
    imageUrl:
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80",
    isDemo: true,
    rating: 4.7,
    availableSlots: ["06:00 PM", "07:00 PM", "08:00 PM", "09:00 PM"],
    screens: [
      {
        id: "scr-del-1",
        venueId: "venue-del-1",
        name: "CP Promenade LED Wall",
        dimensions: "50 ft × 28 ft (Outdoor 4K LED)",
        aspectRatio: "16:9",
        supportedFormats: ["MP4", "JPG", "PNG"],
        maxDurationSeconds: 60,
        basePriceInr: 8499,
      },
    ],
  },
  {
    id: "venue-che-1",
    slug: "marina-skywalk-screens-chennai",
    name: "Marina Skywalk Mall & Cinema (Demo Venue)",
    category: "mall",
    city: "Chennai",
    area: "Nungambakkam",
    address: "Khader Nawaz Khan Road, Nungambakkam, Chennai 600006",
    description:
      "Upscale lifestyle mall featuring a panoramic concourse LED screen perfect for family celebrations and anniversaries.",
    imageUrl:
      "https://images.unsplash.com/photo-1567449303078-57ad995bd329?auto=format&fit=crop&w=1000&q=80",
    isDemo: true,
    rating: 4.8,
    availableSlots: ["12:30 PM", "04:30 PM", "07:00 PM", "08:30 PM"],
    screens: [
      {
        id: "scr-che-1",
        venueId: "venue-che-1",
        name: "Skywalk Concourse LED",
        dimensions: "30 ft × 17 ft (Indoor HD LED)",
        aspectRatio: "16:9",
        supportedFormats: ["MP4", "JPG", "PNG"],
        maxDurationSeconds: 90,
        basePriceInr: 5999,
      },
    ],
  },
  {
    id: "venue-oth-1",
    slug: "koregaon-event-arena-pune",
    name: "Koregaon Event Display Arena (Demo Venue)",
    category: "event_screen",
    city: "Other Indian cities",
    area: "Koregaon Park, Pune",
    address: "Lane 7, Koregaon Park, Pune 411001",
    description:
      "Open-air luxury courtyard with a dedicated 16:9 event LED stage for private gatherings, proposals, and milestone parties.",
    imageUrl:
      "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1000&q=80",
    isDemo: true,
    rating: 4.7,
    availableSlots: ["06:30 PM", "08:00 PM", "09:30 PM"],
    screens: [
      {
        id: "scr-oth-1",
        venueId: "venue-oth-1",
        name: "Courtyard Stage LED",
        dimensions: "28 ft × 16 ft (Event LED)",
        aspectRatio: "16:9",
        supportedFormats: ["MP4", "MOV", "JPG", "PNG"],
        maxDurationSeconds: 120,
        basePriceInr: 4999,
      },
    ],
  },
];

export const CUSTOMER_REVIEWS = [
  {
    id: "rev-1",
    author: "Aarav Mehta",
    city: "Bengaluru",
    occasion: "Romantic Proposal",
    rating: 5,
    comment:
      "Seeing our 5-year journey play on a 46-foot cinema screen before the movie left her speechless. The preview studio made it effortless.",
  },
  {
    id: "rev-2",
    author: "Sneha Reddy",
    city: "Hyderabad",
    occasion: "Parents' 25th Anniversary",
    rating: 5,
    comment:
      "My parents couldn't believe their wedding photos were glowing across the mall atrium. Truly unforgettable.",
  },
  {
    id: "rev-3",
    author: "Rohan Kapoor",
    city: "Mumbai",
    occasion: "Best Friend's 30th Birthday",
    rating: 5,
    comment:
      "Uploaded 12 photos and a 30-second clip, picked the Cinematic template, and the 16:9 preview looked like a real film trailer.",
  },
];

export const INITIAL_DEMO_BOOKINGS: BookingRecord[] = [
  {
    id: "bk-demo-101",
    bookingReference: "SRP-2026-1042",
    projectId: "proj-demo-1",
    projectTitle: "Happy 25th Anniversary Mom & Dad",
    venueId: "venue-hyd-1",
    venueName: "Jubilee Grand Atrium Mall (Demo Venue)",
    screenName: "Central Atrium Mega LED",
    city: "Hyderabad",
    slotDate: "2026-12-14",
    slotTime: "07:30 PM",
    campaignDurationSeconds: 60,
    baseAmountInr: 6499,
    gstAmountInr: 1170,
    totalAmountInr: 7669,
    status: "Awaiting Venue Confirmation",
    paymentStatus: "test_authorized",
    isDemoBooking: true,
    createdAt: "2026-12-01T10:30:00Z",
  },
];
