# Olive & Ember: AI Restaurant Booking Agent

A full restaurant website with an AI host that answers guests' questions and books, changes or cancels tables. "Olive & Ember" is a fictional restaurant in Austin, TX, built as a working demo of an AI booking agent for a local business.

**Live demo:** https://ai-restaurant-agent-orcin.vercel.app

![Olive, the AI host, checking a table for 4 on the home page](docs/chat.jpg)

## What it does

**For guests**
- **Olive, the AI host.** Chat in plain language: "table for 4 Saturday around 8". Olive checks live availability, suggests the nearest free times, books the table and gives a reference code. She also answers menu, hours, parking and policy questions, and can find, move or cancel an existing booking.
- **Online booking form** with live slot availability ("Only 2 left"), table assignment and food pre-orders.
- **Customer accounts** (email and password) with a profile and booking history.
- **Booking tokens.** The first booking is free. Extra bookings, changes and food pre-orders take a small refundable token, paid by UPI, card or netbanking (Razorpay) or by card (Stripe), in test mode.
- **Offers and promo codes.** Home page banners and codes such as `NEW10` (10% off for first-time guests). Each guest can use a code once.
- **Prices in five currencies** (USD, INR, EUR, GBP, AED), everywhere including the chat.
- Light and dark theme, menu with veg and non-veg filter, gallery, rooftop events page.

**For the owner (`/admin`)**
- Sales dashboard: revenue, bookings, covers, peak hours, busiest days, top dishes and booking channels.
- **Floor view:** pick any date and time. Booked tables show in green, with counts of booked and free tables.
- Bookings, customers, tables and seats, and offers with a live banner preview.
- Handoffs: when Olive can't help (private events, complaints), she passes the conversation to staff.

![Admin floor view: booked tables in green](docs/admin-floor.jpg)

## How the AI host works

Olive runs on the **Gemini API with function calling**. The model never guesses availability or prices. It calls server-side tools and only repeats what they return:

| Tool | What it does |
|---|---|
| `get_restaurant_info` | Hours, policies, offers, parking, events |
| `search_menu` | Dishes by cuisine, diet or keyword |
| `check_availability` | Free times for a date and party size |
| `create_reservation` | Books a table, only after the guest says yes |
| `find_reservation` | Looks up a booking by code and phone |
| `reschedule_reservation` | Changes time, guests or food pre-order |
| `cancel_reservation` | Cancels and works out any refund |
| `escalate_to_human` | Hands the conversation to staff |

Every tool validates its input, and booking rules (opening hours, lead time, party size, one active booking per slot, tokens) are enforced on the server, so the chat and the booking form follow the same rules. If the main model times out, the agent falls back to a second model.

## Tech stack

- **Next.js 16** (App Router) with **TypeScript** and **Tailwind CSS v4**
- **Gemini API** (`@google/genai`) for the AI host
- **Supabase**: PostgreSQL, Auth, row-level security
- **Razorpay** and **Stripe** (test mode) for booking tokens
- **Resend** for confirmation emails
- **SweetAlert2** for dialogs
- Deployed on **Vercel**. Every service runs on a free tier.

## Run it locally

You need Node.js 20 or newer.

```bash
git clone https://github.com/Rammsharma/ai-restaurant-agent.git
cd ai-restaurant-agent
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

### Environment variables

Only `GEMINI_API_KEY` is required. Without the others the app still runs, with fewer features.

| Variable | Needed for |
|---|---|
| `GEMINI_API_KEY` | The AI host. Free key at [Google AI Studio](https://aistudio.google.com/apikey) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Customer accounts and the Postgres database |
| `ADMIN_PASSWORD` | Protects `/admin` |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | UPI and card tokens (test mode) |
| `STRIPE_SECRET_KEY` | International card tokens (test mode) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Confirmation emails |
| `NEXT_PUBLIC_SITE_URL` | Links in the sitemap, structured data and `llms.txt` |

Where data is stored: Supabase if its keys are set, otherwise MongoDB if `MONGODB_URI` is set, otherwise a local JSON file (`.data/db.json`). The JSON file is fine for trying it out locally but doesn't work on Vercel.

### Supabase setup

1. Create a free project at [supabase.com](https://supabase.com).
2. In the SQL Editor, run the files in `supabase/migrations/` in order (oldest first).
3. Under Authentication → URL Configuration, set the Site URL to your site's address.
4. Add the project URL, the publishable (anon) key and the service role key to `.env.local`.

The service role key is secret. It is only used on the server and must never be committed.

## Deploy

Import the repo on [Vercel](https://vercel.com), add the environment variables above, and deploy. Then set `NEXT_PUBLIC_SITE_URL` and the Supabase Site URL to your Vercel address.

## Project structure

```
src/
  app/(site)/      Public pages: home, menu, reserve, manage, account, rooftop
  app/admin/       Owner dashboard
  app/api/         Chat, reservations, availability, payments, offers, admin APIs
  components/      UI: chat widget, booking form, admin panels, charts
  lib/agent/       AI host: system prompt, tools, agent loop
  lib/             Booking rules, availability, payments, coupons, storage
supabase/
  migrations/      Database schema, row-level security and grants
```

## Note

This is a demo. The restaurant, menu and offers are made up, bookings aren't real, and payments run in test mode, so no money moves.
