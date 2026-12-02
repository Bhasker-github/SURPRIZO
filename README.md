# SURPRIZO – Premium Big Screen Surprise Experience Platform

> **Tagline:** *"Make Their Moment Unforgettable."*

SURPRIZO is a full-stack Next.js, TypeScript, Tailwind CSS, Supabase, and Razorpay platform that enables customers to design personalized big-screen surprises and request slots on cinema theatre screens and shopping mall digital displays across India.

## Project Structure

```text
surprizo/
├── .env.example
├── next.config.ts
├── package.json
├── supabase/
│   └── schema.sql                # Complete PostgreSQL + RLS schema
└── src/
    ├── app/
    │   ├── layout.tsx            # Dark luxury root layout
    │   ├── globals.css           # Glassmorphism & gradient utilities
    │   ├── page.tsx              # Home page (Hero, 10 Categories, Venues, Pricing, FAQ)
    │   ├── studio/page.tsx       # 5-Step Surprise Creation Studio + 16:9 Preview + QR
    │   ├── venues/page.tsx       # Demo Venue Marketplace (City & Category filters)
    │   ├── venues/[id]/page.tsx  # Venue Detail & Screen Specs
    │   ├── book/page.tsx         # 9-Step Booking Workflow & INR Breakdown
    │   ├── auth/page.tsx         # Supabase Auth (Email + Google)
    │   ├── dashboard/page.tsx    # Customer Dashboard (Drafts, Bookings, Receipts)
    │   ├── admin/page.tsx        # Admin Console (KPIs, Approvals, Moderation)
    │   └── api/payments/
    │       ├── create-order/route.ts
    │       └── verify/route.ts
    ├── components/
    │   ├── Navbar.tsx
    │   └── Footer.tsx
    └── lib/
        ├── types.ts
        ├── demo-data.ts
        └── supabase/
            ├── client.ts
            └── server.ts
```

## 1. Local Development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. Without Supabase/Razorpay keys, SURPRIZO automatically runs in **Demo Mode** with clearly labelled demo venues and test-mode booking flows.

## 2. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. Create a **private** storage bucket named `surprise-media`.
4. Copy your Project URL, Anon Key, and Service Role Key into `.env.local`.
5. Enable Email & Google providers under **Authentication → Providers**.

## 3. Razorpay Integration (Test Mode)

1. Create a Razorpay account and switch to **Test Mode**.
2. Generate API keys under **Settings → API Keys**.
3. Add `NEXT_PUBLIC_RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to `.env.local`.
4. Server-side HMAC SHA256 signature verification is handled in `src/app/api/payments/verify/route.ts`.

## 4. Vercel Deployment

1. Push this repository to GitHub.
2. Import the project in [vercel.com](https://vercel.com).
3. Add all environment variables from `.env.example` in Vercel Project Settings.
4. Deploy.
