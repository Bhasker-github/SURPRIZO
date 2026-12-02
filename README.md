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
    │   ├── auth/page.tsx         # Supabase Phone OTP and Google authentication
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

Open `http://localhost:3000`. Demo venues and test-mode booking flows are labelled as such. Sign-in requires Supabase configuration; phone OTP additionally requires an SMS provider, and Google sign-in requires Google OAuth credentials. Without a verified Supabase session, protected pages remain unavailable.

The first page is the sign-in/sign-up screen. All application pages require a Supabase-verified session; there is no demo sign-in bypass.

## 2. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. Run `supabase/migrations/20261203000000_role_access_and_activity.sql` to enable role controls and the private activity monitor.
4. Run `supabase/migrations/20261203010000_phone_otp_profile.sql` so verified phone numbers are saved in new account profiles.
5. Create a **private** storage bucket named `surprise-media`.
6. Add your Supabase Project URL and Anon Key to `.env.local`. Never expose a Service Role Key in browser code.
7. Enable **Phone** under **Authentication → Providers** and configure an SMS provider under **Authentication → SMS provider**. Supabase sends the sign-in OTP through this provider; SMS delivery may incur provider charges.
8. To enable Google sign-in, create a **Web application** OAuth client in [Google Auth Platform](https://console.cloud.google.com/auth/clients). Add your app origins (for example `http://localhost:3000` and `https://<your-vercel-domain>`) as authorized JavaScript origins. Add the Supabase callback URL shown on **Authentication → Providers → Google** as an authorized redirect URI in Google.
9. Paste the Google OAuth Client ID and Client Secret into **Authentication → Providers → Google** in Supabase, then enable and save the provider. Keep the client secret in Supabase; do not put it in `.env.local`, browser code, or source control.
10. In **Authentication → URL Configuration**, set the Site URL to your production app URL and allow redirect URLs for `http://localhost:3000/auth/callback` and `https://<your-vercel-domain>/auth/callback` (include each deployed domain you use).

Users can continue with Google or use the phone flow: enter a phone number in international format (for example `+919876543210`), request an SMS OTP, then verify the 6-digit code. Phone registration asks for a full name and always creates a Customer account. Google sign-in can create a Supabase account when provider sign-ups are enabled. All new accounts receive the Customer role; staff roles are assigned privately.

### Roles and staff access

- Public registration always creates a **Customer** account. People cannot choose or elevate their own role.
- **Admin** can review registered account emails, bookings, payment status, and assign Customer, Network, or Admin roles. Admins cannot change their own role, and the last Admin cannot be demoted.
- **Network** can view account email/name and recent successful sign-ins, checkout starts, and user-initiated payment cancellations. The monitor does not expose passwords, card information, payment signatures, or API secrets. A cancellation entry records the user's action; it does not mean a refund was processed.
- The activity log starts after the migration is installed; it does not include events from before setup.
- The current studio drafts and demo bookings are stored in account-scoped browser storage; they do not sync across devices or represent gateway-confirmed transactions. Supabase RLS protects records written to the database. Real payment cancellation status requires a Razorpay webhook and persisted bookings.

To establish the first Admin, create and verify your own account, then run this once in the Supabase SQL Editor, replacing the email:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE lower(email) = lower('you@example.com');
```

After adding `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel Project Settings, redeploy. Without Supabase, the site remains in demo mode: demo accounts are customer-only, staff pages stay protected, and activity is not persisted.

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
