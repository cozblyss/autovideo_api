# Employee X — Marketing & Sales Site

Production-ready Next.js 14 (App Router, TypeScript) marketing site for the Employee X AI workforce platform. Single-page sales site, Stripe Checkout for one-time purchases, signed Cloudflare R2 download URLs, automated Resend confirmation emails, and an `/upgrade` page that calculates difference pricing.

## Stack

- **Next.js 14** (App Router, TypeScript)
- **Tailwind CSS** for styling (Inter, dark theme)
- **Stripe** Checkout + webhooks for one-time payments and upgrade flow
- **Cloudflare R2** (S3-compatible) for secure file delivery via 48-hour signed URLs
- **Resend** for purchase confirmation emails
- **Vercel** for hosting

## Project layout

```
app/
  layout.tsx               root layout (Inter, metadata)
  page.tsx                 single-page marketing site
  globals.css              Tailwind + dark theme
  upgrade/page.tsx         upgrade flow page
  api/
    checkout/route.ts          POST → creates Stripe Checkout session
    stripe-webhook/route.ts    POST → handles checkout.session.completed
    upgrade-lookup/route.ts    POST → returns owned + available upgrades
    upgrade-checkout/route.ts  POST → creates difference-price upgrade session
components/
  Header, Hero, PainPoints, Solution, ProductCards, ProductCard,
  Guarantee, FAQ, Footer, UpgradeFlow, Reveal, Logo
lib/
  products.ts   product catalog + Stripe price ID mapping
  stripe.ts     Stripe client
  r2.ts         R2 signed-URL helper
  email.ts      Resend confirmation email
  upgrade.ts    purchase history → upgrade summary
```

## Local setup

```bash
npm install
cp .env.local.example .env.local
# fill in values (see below)
npm run dev
```

Open http://localhost:3000.

### Environment variables

All required env vars (place in `.env.local`):

| Variable | What it is |
| --- | --- |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_test_...` or `sk_live_...`) |
| `STRIPE_WEBHOOK_SECRET` | Webhook signing secret (`whsec_...`) |
| `STRIPE_PRICE_ID_SCOUT` | Stripe price ID for Hunter: Scout ($499) |
| `STRIPE_PRICE_ID_OUTREACH` | Stripe price ID for Hunter: Outreach ($999) |
| `STRIPE_PRICE_ID_NETWORKER` | Stripe price ID for The Networker ($699) |
| `STRIPE_PRICE_ID_SEO` | Stripe price ID for SEO & Social ($599) |
| `STRIPE_PRICE_ID_FOUNDING_TEAM` | Stripe price ID for The Founding Team ($1,997) |
| `RESEND_API_KEY` | Resend API key (`re_...`) |
| `RESEND_FROM_EMAIL` | From line, e.g. `Employee X <hello@employeex.ai>` |
| `CLOUDFLARE_R2_ACCESS_KEY` | R2 access key ID |
| `CLOUDFLARE_R2_SECRET_KEY` | R2 secret access key |
| `CLOUDFLARE_R2_BUCKET_NAME` | R2 bucket name |
| `CLOUDFLARE_R2_ENDPOINT` | `https://<account-id>.r2.cloudflarestorage.com` |
| `NEXT_PUBLIC_SITE_URL` | Public site origin (used in success/cancel URLs and emails) |
| `SUPPORT_PHONE_NUMBER` | Phone number printed in confirmation emails |

## Third-party setup

### 1. Stripe

1. Create a Stripe account.
2. **Products + prices** — create five one-time products and copy each price ID into the env vars above:
   - Hunter: Scout — $499 USD
   - Hunter: Outreach — $999 USD
   - The Networker — $699 USD
   - SEO & Social Manager — $599 USD
   - The Founding Team — $1,997 USD
3. **Webhook endpoint** — Developers → Webhooks → Add endpoint:
   - URL: `https://<your-domain>/api/stripe-webhook`
   - Event: `checkout.session.completed`
   - Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Local dev with the Stripe CLI: `stripe listen --forward-to localhost:3000/api/stripe-webhook` and use the printed webhook secret.

### 2. Cloudflare R2

1. Create an R2 bucket (e.g. `employee-x-deliverables`).
2. Upload the deliverables. The keys must match `lib/products.ts`:
   - `deliverables/hunter-scout.zip`
   - `deliverables/hunter-outreach.zip`
   - `deliverables/the-networker.zip`
   - `deliverables/seo-social-manager.zip`
   - `deliverables/founding-team.zip`
3. Create an R2 API token with read access; copy the access key, secret key, and S3-compatible endpoint into env vars.
4. Keep the bucket private — the app generates 48-hour signed URLs at delivery.

### 3. Resend

1. Create a Resend account and verify your sending domain (e.g. `employeex.ai`).
2. Generate an API key; set `RESEND_API_KEY` and `RESEND_FROM_EMAIL`.

## Deploying to Vercel

1. Push this repo to GitHub.
2. In Vercel, **New Project** → import the repo. Framework auto-detects as Next.js.
3. **Environment Variables** — paste every value from `.env.local.example` (production values).
4. Deploy. Vercel will return a production URL.
5. Update `NEXT_PUBLIC_SITE_URL` to that URL (or your custom domain) and redeploy.
6. In Stripe, point the webhook endpoint at `https://<your-domain>/api/stripe-webhook` and copy the production signing secret into `STRIPE_WEBHOOK_SECRET`.
7. Send a real test purchase against your test mode keys, confirm:
   - Checkout success redirects back to the site.
   - The webhook generates a 48-hour signed URL.
   - Resend delivers the confirmation email with the download link, support phone number, and (for Scout buyers) the upgrade nudge.

## Purchase flow (under the hood)

1. User clicks **Buy Now** → `POST /api/checkout` with `{ productId }`.
2. Server creates a Stripe Checkout session with `metadata.product_id` set and returns the hosted URL.
3. Stripe redirects to its hosted checkout. No card data hits the server.
4. On success, Stripe sends `checkout.session.completed` to `/api/stripe-webhook`.
5. Server resolves the product (via line item price ID + metadata fallback), generates a 48-hour signed R2 URL, and triggers Resend.
6. Buyer receives the confirmation email with the download link, setup guidance, support phone number, and an upgrade link if applicable.

## Upgrade flow (`/upgrade`)

1. Buyer enters their order email → `POST /api/upgrade-lookup`.
2. Server queries Stripe customers by email, walks their paid checkout sessions, resolves owned products, and computes:
   - **Owned** — products they already have (Founding Team unlocks all four; Outreach implies Scout).
   - **Available** — every higher-priced product, with the difference vs. the highest-priced owned product.
3. User picks an upgrade → `POST /api/upgrade-checkout` creates a Stripe session with an ad-hoc `price_data` for the difference only and `metadata.upgrade_target_product_id` set.
4. The same webhook handler delivers the new product's files via the same email confirmation pipeline.

## Notes & tradeoffs

- The webhook is simple and idempotent at the email/delivery boundary because Resend send is the only side effect; if you re-deliver, duplicate emails are possible. If you need stricter idempotency, persist `session.id` in a KV/database before sending.
- Upgrade lookup walks Stripe Checkout sessions per matching customer (limit 50) — fine for most volumes. Add Postgres / KV when you need denormalized order history.
- All product copy lives in `lib/products.ts` — edit there to update names, prices, descriptions, file keys, and upgrade notes without touching components.
