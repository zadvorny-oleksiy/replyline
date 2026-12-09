import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import Link from "next/link";

import { LiveDemo } from "@/components/landing/try-questions";
import { DEMO_ASSISTANT_ID } from "@/lib/demo";
import { PLANS } from "@/lib/plans";

const display = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "700", "800"],
});

export const metadata: Metadata = {
  title: { absolute: "Replyline: a website assistant that answers from your own documents" },
  description:
    "Upload your FAQ, price list or policies. Paste one line into your website. Customers get answers at any hour, and questions you haven't covered come to you as leads in Telegram.",
};

const ink = "text-[#1B1F3B]";
const muted = "text-[#5B6080]";

function Bubble({ from, children }: { from: "visitor" | "assistant"; children: React.ReactNode }) {
  return (
    <p
      className={
        from === "visitor"
          ? "ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-[#4B3FE0] px-3.5 py-2 text-sm text-white"
          : "max-w-[85%] rounded-2xl rounded-bl-md bg-[#E7E9F6] px-3.5 py-2 text-sm text-[#1B1F3B]"
      }
    >
      {children}
    </p>
  );
}

export default function LandingPage() {
  return (
    <div className={`${display.variable} flex-1 bg-[#F5F6FB] ${ink}`}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <Link
          href="/"
          className="flex items-center gap-2 font-[family-name:var(--font-display)] text-lg font-bold"
        >
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-xl rounded-bl-sm bg-[#4B3FE0] text-white"
          >
            R
          </span>
          Replyline
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-4">
          <a href="#how" className="hidden rounded px-2 py-1 hover:text-[#4B3FE0] sm:inline">
            How it works
          </a>
          <a href="#pricing" className="hidden rounded px-2 py-1 hover:text-[#4B3FE0] sm:inline">
            Pricing
          </a>
          <Link href="/login" className="rounded px-2 py-1 whitespace-nowrap hover:text-[#4B3FE0]">
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-full bg-[#1B1F3B] px-4 py-2 font-medium whitespace-nowrap text-white hover:bg-[#4B3FE0]"
          >
            <span className="sm:hidden">Start free</span>
            <span className="hidden sm:inline">Create your assistant</span>
          </Link>
        </nav>
      </header>

      <main id="main">
        {/* Hero: the product itself, live. */}
        <section className="mx-auto grid max-w-6xl gap-12 px-5 pt-8 pb-20 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:pt-16">
          <div className="grid gap-6">
            <h1 className="font-[family-name:var(--font-display)] text-[clamp(2.4rem,5.5vw,4.4rem)] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance">
              Your customers ask at 23:47. Your website answers.
            </h1>
            <p className={`max-w-[34rem] text-lg leading-relaxed ${muted}`}>
              Upload your FAQ, price list or delivery terms. Replyline turns them into a chat
              assistant for your website that answers only from what you wrote, in your
              customer&apos;s language. What it can&apos;t answer comes to you as a lead.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="rounded-full bg-[#4B3FE0] px-6 py-3 font-medium text-white shadow-[0_8px_20px_-8px_#4B3FE0] hover:bg-[#3A2FC4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B3FE0]"
              >
                Create your assistant, free
              </Link>
              <Link
                href="/demo"
                className="rounded-full px-4 py-3 font-medium underline-offset-4 hover:underline"
              >
                See it on a shop website
              </Link>
            </div>
            <p className={`text-sm ${muted}`}>
              Free plan: 100 answers a month, no card. Setup takes about 10 minutes.
            </p>
          </div>
          <LiveDemo assistantId={DEMO_ASSISTANT_ID} />
        </section>

        {/* How it works: a real sequence, so it is numbered. */}
        <section
          id="how"
          aria-labelledby="how-heading"
          className="border-y border-[#1B1F3B]/10 bg-white"
        >
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2
              id="how-heading"
              className="max-w-2xl font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight"
            >
              From your documents to a working chat in three steps
            </h2>
            <ol className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8">
              <li className="grid content-start gap-4">
                <span className="font-[family-name:var(--font-display)] text-5xl font-extrabold text-[#4B3FE0]">
                  1
                </span>
                <h3 className="text-lg font-semibold">Add what you already have</h3>
                <p className={muted}>
                  PDF, text or Markdown: the FAQ, the menu, the returns policy. Up to 5 documents on
                  Free.
                </p>
                <ul
                  className="grid gap-1.5 rounded-xl bg-[#F5F6FB] p-3 text-sm"
                  aria-label="Example documents"
                >
                  <li className="flex justify-between gap-2">
                    <span>FAQ.pdf</span>
                    <span className={muted}>2 pages</span>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span>Delivery and returns</span>
                    <span className={muted}>pasted text</span>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span>Café menu.md</span>
                    <span className={muted}>1 page</span>
                  </li>
                </ul>
              </li>
              <li className="grid content-start gap-4">
                <span className="font-[family-name:var(--font-display)] text-5xl font-extrabold text-[#4B3FE0]">
                  2
                </span>
                <h3 className="text-lg font-semibold">Paste one line into your site</h3>
                <p className={muted}>
                  Works on any website: WordPress, Shopify, Wix, Tilda or hand-made HTML.
                </p>
                <pre className="overflow-x-auto rounded-xl bg-[#1B1F3B] p-3 text-xs leading-relaxed text-[#E7E9F6]">
                  <code>{`<script src="https://…/widget.js"\n  data-assistant="7b0e…8e10" defer>\n</script>`}</code>
                </pre>
              </li>
              <li className="grid content-start gap-4">
                <span className="font-[family-name:var(--font-display)] text-5xl font-extrabold text-[#4B3FE0]">
                  3
                </span>
                <h3 className="text-lg font-semibold">Customers get answers, you get leads</h3>
                <p className={muted}>
                  Every answer shows which document it came from. You see every conversation.
                </p>
                <div
                  className="grid gap-2 rounded-xl bg-[#F5F6FB] p-3"
                  aria-label="Example conversation"
                >
                  <Bubble from="visitor">How much is delivery?</Bubble>
                  <Bubble from="assistant">$5.90, free over $50. Express next-day is $12.</Bubble>
                </div>
              </li>
            </ol>
          </div>
        </section>

        {/* The differentiator: honest "I don't know" that turns into a lead. */}
        <section
          aria-labelledby="gaps-heading"
          className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-2 lg:items-center"
        >
          <div className="grid gap-5">
            <h2
              id="gaps-heading"
              className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-balance"
            >
              When it doesn&apos;t know, it says so and takes a message
            </h2>
            <p className={`text-lg leading-relaxed ${muted}`}>
              The assistant never makes up prices or promises. If the answer isn&apos;t in your
              documents, it asks the customer for a name and a phone or email, and sends it to your
              Telegram, a Google Sheet or your CRM.
            </p>
            <p className={`leading-relaxed ${muted}`}>
              Those questions also appear on your dashboard as gaps. Add the missing line to your
              FAQ, and next time the assistant answers by itself.
            </p>
          </div>
          <div className="relative grid gap-3 rounded-3xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(27,31,59,0.35)]">
            <Bubble from="visitor">Can I bring my dog inside?</Bubble>
            <Bubble from="assistant">
              Dogs are welcome on the terrace. I don&apos;t have information about inside. Leave
              your contact and the team will reply.
            </Bubble>
            <Bubble from="visitor">Olena, +380 67 123 4567</Bubble>
            <div
              className="mt-3 -mr-2 ml-auto w-[88%] rotate-[1.5deg] rounded-md bg-[#FFD84D] p-4 text-sm text-[#1B1F3B] shadow-[0_10px_20px_-12px_rgba(27,31,59,0.6)]"
              aria-label="Telegram notification example"
            >
              <p className="font-semibold">📥 New lead · Lumen Coffee</p>
              <p className="mt-1">👤 Olena · 📞 +380 67 123 4567</p>
              <p className="mt-1">❓ “Can I bring my dog inside?”</p>
            </div>
          </div>
        </section>

        <section
          id="pricing"
          aria-labelledby="pricing-heading"
          className="border-t border-[#1B1F3B]/10 bg-white"
        >
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2
              id="pricing-heading"
              className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight"
            >
              Pricing
            </h2>
            <p className={`mt-2 ${muted}`}>
              Start free. Upgrade when customers start using it. Cancel any time.
            </p>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {Object.values(PLANS).map((plan) => (
                <div
                  key={plan.id}
                  className={
                    plan.id === "pro"
                      ? "grid gap-5 rounded-3xl bg-[#1B1F3B] p-7 text-white"
                      : "grid gap-5 rounded-3xl border border-[#1B1F3B]/15 p-7"
                  }
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold">
                      {plan.name}
                    </h3>
                    <p>
                      <span className="font-[family-name:var(--font-display)] text-4xl font-extrabold">
                        ${plan.priceUsd}
                      </span>
                      <span className={plan.id === "pro" ? "text-white/70" : muted}> a month</span>
                    </p>
                  </div>
                  <ul className={`grid gap-2 ${plan.id === "pro" ? "text-white/85" : muted}`}>
                    <li>{plan.answers.toLocaleString("en-US")} answers a month</li>
                    <li>Up to {plan.documents} documents</li>
                    <li>Website chat, leads, Telegram and webhook notifications</li>
                  </ul>
                  <Link
                    href="/signup"
                    className={
                      plan.id === "pro"
                        ? "justify-self-start rounded-full bg-[#FFD84D] px-5 py-2.5 font-medium text-[#1B1F3B] hover:bg-white"
                        : "justify-self-start rounded-full border border-[#1B1F3B] px-5 py-2.5 font-medium hover:bg-[#1B1F3B] hover:text-white"
                    }
                  >
                    {plan.id === "pro" ? "Start free, upgrade later" : "Create your assistant"}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="faq-heading" className="mx-auto max-w-3xl px-5 py-20">
          <h2
            id="faq-heading"
            className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight"
          >
            Questions owners ask
          </h2>
          <div className="mt-8 divide-y divide-[#1B1F3B]/10 border-y border-[#1B1F3B]/10">
            {[
              {
                q: "Can it say something wrong about my business?",
                a: "It is instructed to answer only from your documents and to say when it doesn't know. Every answer is logged with its source, so you can check what it said and fix the document behind it.",
              },
              {
                q: "Which languages does it speak?",
                a: "It replies in the language the customer writes in, even if your documents are in another one. Ukrainian, English, Polish, German and most others work.",
              },
              {
                q: "Do I need a developer?",
                a: "No. If you can paste a line of text into your website builder, you can install it. The chat runs in its own frame and doesn't change your site's design.",
              },
              {
                q: "What happens to my documents?",
                a: "They are stored in your account and used only to answer your customers. Delete a document and the assistant stops using it right away.",
              },
            ].map((item) => (
              <details key={item.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span
                    aria-hidden
                    className="text-2xl text-[#4B3FE0] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className={`mt-3 leading-relaxed ${muted}`}>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <div className="grid gap-6 rounded-[32px] bg-[#4B3FE0] px-8 py-14 text-white md:grid-cols-[1fr_auto] md:items-center md:px-14">
            <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-balance md:text-4xl">
              Put your FAQ to work tonight.
            </h2>
            <Link
              href="/signup"
              className="justify-self-start rounded-full bg-white px-6 py-3 font-medium text-[#1B1F3B] hover:bg-[#FFD84D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Create your assistant, free
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={`mx-auto flex max-w-6xl flex-wrap justify-between gap-4 border-t border-[#1B1F3B]/10 px-5 py-8 text-sm ${muted}`}
      >
        <p>Replyline is a portfolio project. Lumen Coffee Roasters is a fictional business.</p>
        <p>Built by Oleksii Zadvornyi with Next.js, Supabase, Claude and Stripe.</p>
      </footer>
    </div>
  );
}
