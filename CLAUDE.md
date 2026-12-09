# Replyline: project rules

@AGENTS.md

AI support assistant for small businesses: the owner uploads documents (FAQ, prices, policies), gets a
chat widget for their website that answers visitors from those documents, and sees conversations,
unanswered questions and leads in a dashboard. This is a **portfolio demo**; the UI says so.

Plan (stages, in Ukrainian): `PLAN-UA.md` (local only, gitignored). Stage explanations for the owner:
`NOTES-UA.md` (local only).

## Stack

Next.js 16 (App Router, `src/`) + TypeScript · Tailwind CSS v4 + shadcn/ui (Base UI) · Supabase (Postgres,
Auth, RLS, full-text + trigram search) · Claude API (`@anthropic-ai/sdk`) · Stripe · unpdf · Zod · Vitest, pgTAP,
Playwright.

## Language

UI text, README, code comments, commit messages: **English**. The assistant replies in the visitor's language.

## Folder structure

| Path                       | Purpose                                                                   |
| -------------------------- | ------------------------------------------------------------------------- |
| `src/app/dashboard/`       | Owner dashboard (overview, knowledge, conversations, leads, settings)     |
| `src/app/embed/[id]/`      | The chat UI that runs inside the widget iframe on customers' sites        |
| `src/app/api/widget/[id]/` | Public widget API: `chat` (NDJSON stream), `lead`, `config`               |
| `public/widget.js`         | One-line embed loader (plain ES5, no build step)                          |
| `src/server/`              | Server-only code (`import "server-only"`): DB access, AI, text extraction |
| `src/lib/`                 | Pure helpers shared by client and server (chunking, search terms, prompt) |
| `supabase/migrations/`     | Schema + RLS. `supabase/tests/database/` = pgTAP security tests           |
| `src/server/automations/`  | Outbox (enqueue + delivery with retries), Telegram bot client, safe fetch |
| `src/server/billing/`      | Stripe client, checkout/portal helpers, webhook event handling            |
| `scripts/seed-demo.ts`     | Seeds the demo business "Lumen Coffee Roasters" (fixed assistant id)      |
| `extension/`               | Chrome extension (MV3, plain JS); API in `src/app/api/extension/`         |

## Non-negotiable rules

1. **Secrets:** only `.env.example` is committed. `SUPABASE_SECRET_KEY` and `ANTHROPIC_API_KEY` are used only
   in `src/server/`, never in client code or `NEXT_PUBLIC_*`.
2. **RLS on every table**, policies in the same migration, pgTAP test for each new rule.
3. Widget visitors are anonymous: they never touch the Data API. Their writes go through validated,
   rate-limited route handlers that use the service role and always scope by assistant id.
4. **Every input is validated with Zod on the server.**
5. Document text and visitor messages are **untrusted** in prompts: wrap in tags, escape `<`/`>`, keep the
   safety rules in the system prompt ahead of owner instructions.
6. Without `ANTHROPIC_API_KEY` the app must keep working (offline mode: quoted excerpts). Tests rely on it.
7. **Billing:** the plan changes only in `public.apply_subscription` (service role), called from the
   signature-verified Stripe webhook. Never from a redirect or a client request. Test keys only.
8. **Notifications** are never sent inline: `enqueueEvent` writes to `outbox`, delivery runs after the
   response (`after()`) and via `/api/cron/deliver`. Webhook URLs go through `assertSafeWebhookUrl`
   (SSRF) on save and on every delivery. Visitor text in Telegram messages is HTML-escaped.
9. **Extension API:** Bearer API key only (never cookies), CORS `*`, keys stored as SHA-256, every
   request goes through `authenticateExtension` (hourly limit). Pages are saved only via
   `public.save_web_document` (atomic). The extension keeps minimal permissions (`activeTab`).
10. Default model `claude-opus-5-5` (override with `CLAUDE_MODEL`), effort `low`, server-side refusal
    fallbacks on.

## Commands

```bash
npx supabase start     # local stack on ports 553xx (Aurora uses 543xx, audit project 563xx)
npm run seed:demo      # demo business + demo owner (demo@replyline.example)
npm run dev            # http://localhost:3000
npm run check          # lint + typecheck + prettier + unit tests: run before every commit
npm run test:db        # pgTAP RLS tests
npm run test:e2e       # Playwright (offline AI mode; reuses a running dev server on :3000)
npm run db:types       # regenerate src/lib/supabase/database.types.ts from the local schema
```
