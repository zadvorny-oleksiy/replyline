# Replyline

**An AI assistant that answers your customers from your own documents.**

Upload your FAQ, price list or policies, paste one line of code into your website, and visitors get
instant answers in their own language. Questions the assistant couldn't answer become leads and show you
what's missing from your knowledge base.

**Live demo:** https://replyline-six.vercel.app (ask the demo coffee shop's assistant anything, or
create your own assistant for free). **Demo video (1 min):** [docs/demo.mp4](docs/demo.mp4)

> Portfolio project. "Lumen Coffee Roasters" in the demo is a fictional business.

![Landing page with the live demo assistant](docs/screenshots/landing.png)

| The widget on a shop website                | Knowledge base                                      |
| ------------------------------------------- | --------------------------------------------------- |
| ![Chat widget](docs/screenshots/widget.png) | ![Knowledge base](docs/screenshots/knowledge.png)   |
| **Dashboard overview**                      | **Chrome extension setup**                          |
| ![Overview](docs/screenshots/overview.png)  | ![Chrome extension](docs/screenshots/extension.png) |

The live demo runs without an AI key, so answers there are quoted excerpts from the documents
(offline mode). With `ANTHROPIC_API_KEY` set, Claude writes the answers.

## What it does

- **Knowledge base**: upload PDF, TXT or Markdown, or paste text. Documents are split into overlapping
  sections and indexed for full-text + fuzzy (trigram) search in Postgres.
- **Answers grounded in your documents**: the most relevant sections go to Claude with strict
  instructions to answer only from them, in the visitor's language. Each answer shows its sources.
- **Honest "I don't know"**: when the answer isn't in the documents, the assistant says so and opens a
  contact form. The owner sees these questions as gaps on the dashboard.
- **One-line embed**: `<script src=".../widget.js" data-assistant="…" defer></script>` adds a chat
  button; the chat runs in an isolated iframe.
- **Dashboard**: usage against the monthly plan limit, conversations with sources, leads, settings with a
  live preview.
- **Plans and payments**: Free and Pro plans with Stripe Checkout and the Stripe customer portal
  (upgrade, cancel, change card, invoices). Plan limits (answers per month, documents) are enforced in
  the database.
- **Automations**: new leads (and, optionally, unanswered questions) go to the owner's Telegram via a
  bot, and to any HTTPS endpoint as signed JSON webhooks: Google Sheets (a ready Apps Script is
  included), Zapier, Make, n8n. Owners and the operator also get Telegram notices about subscription
  changes and failed payments.
- **Product landing page with a live demo**: the hero is the real widget for the demo business;
  suggested questions are sent into it with `postMessage` (same-origin only), so visitors try the
  product before signing up.
- **Chrome extension**: "Add to knowledge base" saves the page you're on (or just the selected
  text) in one click. It keeps the main content and drops menus, footers and hidden elements, but
  keeps collapsed FAQ answers. Saving the same page again updates it instead of duplicating it.
- **Works without an AI key**: offline mode answers with quoted excerpts, which keeps tests free and
  deterministic.

## Security

- Row Level Security on every table; owners see only their own data (pgTAP tests).
- Website visitors never touch the database API. Their requests go through validated server routes with
  per-conversation, per-IP and monthly limits. IPs are stored only as salted hashes.
- Visitors can only continue their own conversation (checked by assistant + visitor id).
- Document text and visitor messages are treated as untrusted data in the prompt (tagged and escaped),
  with the safety rules ahead of any owner instructions.
- Stripe webhooks are signature-verified, processed once per event id, and applied only if newer than
  the stored state, so retries and out-of-order deliveries can't flip a plan. The plan never changes
  because a browser reached the success page.
- Notifications go through an outbox table and are retried with exponential backoff, so a slow or
  broken endpoint never breaks the chat and nothing is lost. Each job is claimed by one worker only
  (`FOR UPDATE SKIP LOCKED`).
- Webhook URLs are checked against internal addresses before saving and again (after DNS
  resolution) before every delivery (SSRF protection); redirects are not followed. Deliveries are
  signed with HMAC-SHA256 and a timestamp.
- Telegram linking uses single-use, expiring codes (only hashes stored); the bot webhook checks
  Telegram's secret header.
- The Chrome extension asks for the minimum: `activeTab` (it reads a page only when you click its
  icon), `scripting` and `storage`, with no background process. It authenticates with an API key
  the owner creates in the dashboard; only the key's SHA-256 is stored, keys are rate-limited and
  can be revoked. The extension API allows any origin but never uses cookies, and it accepts plain
  http only for localhost. A page is saved atomically (document + sections in one transaction).
- A daily cap on Claude answers across the whole site (`AI_DAILY_ANSWER_LIMIT`, default 300)
  protects a public demo from running up the API bill; over the cap the assistant switches to
  offline mode instead of failing.
- The app refuses live Stripe keys unless explicitly allowed (it is a demo).
- The app can't be framed (clickjacking), except the widget page, which holds no owner data.

## Stack

Next.js 16 · TypeScript · Tailwind CSS · Supabase (Postgres, Auth, RLS) · Claude API · Stripe · Telegram Bot API · Zod ·
Vitest · pgTAP · Playwright · GitHub Actions

## Run locally

```bash
npm install
npx supabase start                       # needs Docker
cp .env.example .env.local               # fill in values from `npx supabase status`
npm run seed:demo
npm run dev                              # http://localhost:3000 (landing), /demo (shop demo)
```

Add `ANTHROPIC_API_KEY` to `.env.local` for real AI answers; without it the assistant runs in offline mode.

For payments, add Stripe **test** keys (`STRIPE_SECRET_KEY=sk_test_…`) and forward webhooks:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook   # prints the whsec_… secret
```

The Pro price and the customer-portal settings are created in your Stripe test account on first use.

### Chrome extension

The source is in `extension/` (Manifest V3, plain JavaScript, no build step). To try it:

1. In the dashboard, open **Chrome extension** and create a key.
2. Open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and choose the
   `extension` folder (or the folder from the dashboard's .zip download).
3. Click the extension icon, paste the key and `http://localhost:3000`, then open any website and
   click the icon again (or press Alt+Shift+K).

`npm run dev` and `npm run build` pack the extension into `public/downloads/replyline-extension.zip`,
set to connect to the site's own address.

## Tests

```bash
npm run check      # lint, types, formatting, 67 unit tests
npm run test:db    # 72 database tests: RLS, plan limits, webhook ordering, delivery queue, API keys
npm run test:e2e   # 17 end-to-end tests: landing demo, chat → lead, widget, billing, Telegram +
                   # webhooks, and the real Chrome extension loaded in Chromium
```
