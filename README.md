# SURPRIZOH – Premium Big Screen Surprise Experience Platform

> **Tagline:** *"Make Their Moment Unforgettable."*

SURPRIZOH is a full-stack Next.js, TypeScript, Tailwind CSS, Supabase, and Razorpay platform that enables customers to design personalized big-screen surprises and request slots on cinema theatre screens and shopping mall digital displays across India.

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
    │   ├── studio/page.tsx       # 5-Step Creator + private media upload + 16:9 preview
    │   ├── venues/page.tsx       # Supabase Venue Marketplace (City & Category filters)
    │   ├── venues/[id]/page.tsx  # Venue Detail & Screen Specs
    │   ├── book/page.tsx         # Persisted Booking Requests & INR Breakdown
    │   ├── auth/page.tsx         # Supabase email/password and Google authentication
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
        ├── catalog.ts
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

Open `http://localhost:3000`. Sample catalog listings are stored in Supabase and clearly labelled; no venue inventory or review is represented as verified partner data. Email/password sign-in uses Supabase Auth; email confirmation for newly registered accounts depends on the project's Auth settings and email delivery. Google sign-in requires Google OAuth credentials. Protected workflows require a verified Supabase session.

The first page is the sign-in/sign-up screen. All application pages require a Supabase-verified session; there is no demo sign-in bypass.

## 2. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. Apply each SQL migration in filename order:
   - `20261203000000_role_access_and_activity.sql`
   - `20261203010000_phone_otp_profile.sql`
   - `20261203020000_catalog_seed_and_public_read.sql`
   - `20261203030000_authenticated_booking_workflows.sql`
   - `20261203040000_payment_order_rate_limiting.sql`
   - `20261203050000_venue_partner_onboarding.sql`
   - `20261209033000_fix_network_application_queue_ambiguity.sql`
   - `20261211010000_repair_customer_profiles.sql`
   - `20261212000000_login_rate_limit.sql`
   - `20261212010000_theatre_owner_slots_notifications.sql`
   - `20261212020000_venue_application_approval_audit.sql`
   These migrations seed the sample catalog, set read policies, create private storage buckets, install authenticated booking/payment workflows, and add theatre-partner application and admin review functions.
4. For the optional Enterprise Command Center, login lockout tracking, audit logs, session tracking, and helpdesk tables, also run `supabase/enterprise_upgrade.sql`.
5. Add your Supabase Project URL and Anon Key to `.env.local`. Never expose a Service Role Key in browser code.
6. Enable **Email** under **Authentication → Providers**. Configure email delivery if email confirmation or password recovery is enabled. Email sign-in uses a password; the app does not use email OTP.
7. To enable Google sign-in, create a **Web application** OAuth client in [Google Auth Platform](https://console.cloud.google.com/auth/clients). Add your app origins (for example `http://localhost:3000` and `https://<your-vercel-domain>`) as authorized JavaScript origins. Add the Supabase callback URL shown on **Authentication → Providers → Google** as an authorized redirect URI in Google.
8. Paste the Google OAuth Client ID and Client Secret into **Authentication → Providers → Google** in Supabase, then enable and save the provider. Keep the client secret in Supabase; do not put it in `.env.local`, browser code, or source control.
9. In **Authentication → URL Configuration**, set the Site URL to your production app URL and allow redirect URLs for `http://localhost:3000/auth/callback` and `https://<your-vercel-domain>/auth/callback` (include each deployed domain you use).

Users sign in or register with their email address and password, or continue with Google. Registration asks for a name and new accounts always receive the Customer role. Supabase may require new accounts to confirm their email before the first password sign-in. Admin, Network, and Venue Partner access is determined by the role already assigned to the authenticated user's Supabase profile. No phone number or role selection is needed.

Typing a staff email does not grant staff access: the user must authenticate with their password (or Google), and the account must already have the matching `admin`, `network`, or `venue_partner` role in its Supabase profile. Existing OTP-only or Google-only staff accounts need a password set in Supabase before password sign-in will work. Do not share staff passwords or store them in source control.

### Roles and staff access

- Public registration always creates a **Customer** account. People cannot choose or elevate their own role.
- **Admin** can review registered account emails, bookings, payment status, and assign Customer, Network, or Admin roles. Venue Partner access is granted through the theatre-application approval workflow. Admins cannot change their own role, and the last Admin cannot be demoted.
- **Network** can view operational activity and a limited theatre-application queue; private owner documents and contact details are restricted to the applicant and administrators.
- **Venue Partner** access is granted only after an administrator approves a customer-submitted theatre application. The application captures venue/address, owner contact, screen inventory and indicative pricing, business/legal details, optional GSTIN, and private proof documents. Approval creates the venue and screens in the catalogue.
- The venue-partner application flow records indicative prices only; it does not collect money. Configure and verify a payment gateway separately before processing production payments.
- The activity log starts after the migration is installed; it does not include events from before setup.
- Surprise projects, private media metadata/files, booking requests, and payment records are persisted in Supabase; the app does not use browser storage as a source of truth.
- The venue/category/template catalog is read from Supabase. Seed venues are sample listings and cannot be approved for payment. Add and verify real venue records before taking production bookings.
- Booking requests are priced and created by a database function using the selected screen price. They remain unconfirmed until staff verifies venue availability.
- An administrator can move a real-venue request to **Payment Pending** only after confirming venue availability. The customer can then pay through Razorpay from the dashboard. Never mark a sample listing as payment-approved.
- Payments are unavailable until Razorpay credentials are configured. The app does not create simulated payment orders or show a successful-payment result when credentials are missing. Configure Razorpay webhooks and refund operations before processing production payments.
- Payment order creation is limited to five attempts per authenticated account per hour. The limit is enforced in Supabase; the order amount is recalculated from the current screen price and booking duration before checkout.

To establish the first Admin, create and verify your own account, then run this once in the Supabase SQL Editor, replacing the email:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE lower(email) = lower('you@example.com');
```

Use inboxes you control, and create/invite each staff account in Supabase Authentication before assigning its role. An existing Admin can assign Network access in the Admin Console. Venue Partner access is granted only by approving a theatre application; for initial Admin or Network provisioning, update the matching profile role in the SQL Editor.

After adding `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel Project Settings, redeploy. Without Supabase, catalog and protected account workflows are unavailable.

### Staging end-to-end tests

The Playwright suite exercises sign-in/out, role routing, theatre application review, booking conflicts, venue decisions, slot blocking, notifications, and booking timelines against Supabase. It creates and deletes disposable staging accounts and records.

1. Apply the migrations above to a dedicated staging Supabase project and configure `.env.local` with that project's URL, anon key, and service-role key. Never point this suite at production.
2. Set `E2E_STAGING_PROJECT_REF` to the staging project's project ref and `E2E_PRODUCTION_PROJECT_REF` to the production project's ref.
3. Set `E2E_ALLOW_STAGING_MUTATIONS=I_UNDERSTAND_E2E_CREATES_AND_DELETES_STAGING_DATA`.
4. Set `E2E_BASE_URL` to the local app (`http://localhost:3000`) or the staging deployment URL. For a remote deployment, also set `E2E_STAGING_APP_HOST` and `E2E_PRODUCTION_APP_HOST` to the corresponding hostnames.
5. Run `npx playwright install chromium` once and `npm run test:e2e`.

The test runner refuses to mutate data unless the configured Supabase URL matches the staging ref, the production ref differs, the explicit confirmation is set, and any remote app host matches its staging allow-list. Keep all keys in local environment files, not source control.

## 3. Razorpay Integration

1. Start with Razorpay **Test Mode** credentials and verify the full checkout against an approved, non-sample venue.
2. Set `NEXT_PUBLIC_RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `.env.local` and Vercel. Never expose the secret to the browser or commit it.
3. The server verifies the checkout HMAC and fetches the payment from Razorpay before marking it captured.
4. Configure and verify a Razorpay webhook for asynchronous payment state, duplicate-event handling, and refunds before switching to Live Mode.

## 4. Vercel Deployment

1. Push this repository to GitHub.
2. Import the project in [vercel.com](https://vercel.com).
3. Add all environment variables from `.env.example` in Vercel Project Settings.
4. Deploy.
