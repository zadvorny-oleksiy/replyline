# Replyline

**An AI assistant that answers your customers from your own documents.**

Upload your FAQ, price list or policies, paste one line of code into your website, and visitors get
instant answers in their own language. Questions the assistant couldn't answer become leads and show you
what's missing from your knowledge base.

> Portfolio project. "Lumen Coffee Roasters" in the demo is a fictional business.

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
- **Works without an AI key**: offline mode answers with quoted excerpts, which keeps tests free and
  deterministic.

## Security

- Row Level Security on every table; owners see only their own data (22 pgTAP tests).
- Website visitors never touch the database API. Their requests go through validated server routes with
  per-conversation, per-IP and monthly limits. IPs are stored only as salted hashes.
- Visitors can only continue their own conversation (checked by assistant + visitor id).
- Document text and visitor messages are treated as untrusted data in the prompt (tagged and escaped),
  with the safety rules ahead of any owner instructions.
- The app can't be framed (clickjacking), except the widget page, which holds no owner data.

## Stack

Next.js 16 · TypeScript · Tailwind CSS · Supabase (Postgres, Auth, RLS) · Claude API · Zod ·
Vitest · pgTAP · Playwright · GitHub Actions

## Run locally

```bash
npm install
npx supabase start                       # needs Docker
cp .env.example .env.local               # fill in values from `npx supabase status`
npm run seed:demo
npm run dev                              # http://localhost:3000/demo
```

Add `ANTHROPIC_API_KEY` to `.env.local` for real AI answers; without it the assistant runs in offline mode.

## Tests

```bash
npm run check      # lint, types, formatting, 25 unit tests
npm run test:db    # 22 database security tests
npm run test:e2e   # 8 end-to-end tests: sign-up → upload → chat → lead, widget embed, API validation
```
