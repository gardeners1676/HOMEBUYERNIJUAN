# HomeBuyer ni Juan: Phase 1

Lead inbox, Book Tripping, auto follow-up SMS and agent mini-sites (`<slug>.homebuyernijuan.ph`).
Next.js 16 on Vercel, Supabase for the database and login, and Semaphore for SMS.

## What's inside

| Path | What it does |
|---|---|
| `proxy.ts` | Sends `juan.homebuyernijuan.ph` to `/sites/juan`, shows the landing page at `/`, and keeps `/dashboard` behind login |
| `app/sites/[slug]` | Agent mini-site: units, amenities, loan calculator, Book Tripping form, QR contact card |
| `app/api/book` | Saves a tripping request: creates or updates the lead, saves the booking, texts the agent, and starts the follow-ups if the buyer agreed to SMS |
| `app/api/cron/followups` | Runs daily at 9AM Manila time: sends the due Day 1/3/7 SMS, then texts each agent the leads they haven't followed up in 3+ days |
| `app/dashboard` | Agent dashboard: Lead Inbox with tags and search, lead details with history, notes and SMS, tripping status, and the follow-up editor |
| `supabase/migrations/0001_init.sql` | Tables and Row Level Security |
| `supabase/seed.sql` | John Corpuz + the Sydney Oasis listing + the default follow-up messages |
| `public/landing.html` | The HomeBuyer ni Juan sales page |

## Setup (about 30 minutes)

1. **Supabase**: create a project at supabase.com (choose the Singapore region). Open the SQL Editor and run `supabase/migrations/0001_init.sql`, then `supabase/seed.sql`.
2. **Supabase Auth**: under Authentication > URL Configuration, set the Site URL to `https://homebuyernijuan.ph` and add `https://homebuyernijuan.ph/auth/callback` to the redirect URLs (also add `http://localhost:3000/auth/callback` for local testing).
3. **Vercel**: import the GitHub repo and add every variable from `.env.example` under Settings > Environment Variables. Values that start with `NEXT_PUBLIC_` are baked in at build time, so redeploy after you change them.
4. **Domain**: in Vercel > Domains, add `homebuyernijuan.ph` and `*.homebuyernijuan.ph`. The wildcard only works if the domain uses Vercel's nameservers, so set them at your registrar.
5. **SMS**: create a Semaphore account, load credits, and put the API key in `SEMAPHORE_API_KEY`. Until then, SMS are only logged (dry run).
6. **Login**: go to `/login` and use the same email as in `seed.sql`. Your account links to the `juan` agent row automatically.

## Run locally

```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
# Mini-site:  http://juan.localhost:3000
# Dashboard:  http://localhost:3000/dashboard
```

## Rules built in

- The automatic SMS sequence starts only when the buyer ticks the consent box (or, for leads you add yourself, when you confirm they agreed). This follows the PH Data Privacy Act.
- The sequence stops once a lead is tagged Reserved, Sold or Cold.
- The public pages never touch the database directly. They go through server code that uses the secret key. Agents can only see their own rows (RLS).

## Not in Phase 1 yet

- Messenger, FB Page comments, TikTok and Viber in the inbox (Phase 2; needs Meta and TikTok app review).
- Posting to FB Groups and Marketplace: Meta has no API for this, so it will be "assisted posting" (ready caption, then one tap to paste).
- Subscriptions with GCash, Maya or card (Phase 3, PayMongo or HitPay).
- Adding new agents from the UI. For now, insert a row in `agents` with their email and slug.
