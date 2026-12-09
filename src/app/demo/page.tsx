import type { Metadata } from "next";
import Script from "next/script";

import { DEMO_ASSISTANT_ID } from "@/lib/demo";

export const metadata: Metadata = {
  title: "Live demo: Lumen Coffee Roasters",
  description: "A fictional coffee shop website with the Replyline chat assistant.",
};

/**
 * A fictional small-business website with the widget embedded exactly as a customer would
 * embed it: one script tag.
 */
export default function DemoPage() {
  return (
    <div className="flex-1 bg-[#f7f1ea] text-[#2b1d14]">
      <div className="bg-[#2b1d14] px-4 py-2 text-center text-xs text-[#f7f1ea]">
        Demo website of a fictional business. Click the chat button in the corner and ask about
        delivery, prices or opening hours.
      </div>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <p className="font-serif text-2xl font-semibold">Lumen Coffee</p>
        <nav className="hidden gap-6 text-sm sm:flex" aria-label="Demo site">
          <span>Shop</span>
          <span>Wholesale</span>
          <span>Visit us</span>
        </nav>
      </header>
      <main className="mx-auto grid max-w-5xl gap-12 px-6 pt-10 pb-24">
        <section className="grid gap-5 sm:max-w-xl">
          <h1 className="font-serif text-5xl leading-tight font-semibold">
            Small-batch coffee, roasted every Tuesday.
          </h1>
          <p className="text-lg text-[#5b4636]">
            Single-origin beans from farms we know by name. Delivered fresh across the country, or
            poured by us at the roastery café.
          </p>
          <div className="flex gap-3">
            <span className="rounded-full bg-[#2b1d14] px-5 py-2.5 text-sm text-[#f7f1ea]">
              Shop beans
            </span>
            <span className="rounded-full border border-[#2b1d14] px-5 py-2.5 text-sm">
              Subscriptions
            </span>
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-3" aria-label="Featured coffees">
          {[
            { name: "Ethiopia Guji", notes: "Peach, jasmine, honey", price: "$18" },
            { name: "Colombia Huila", notes: "Red apple, caramel", price: "$16" },
            { name: "House Espresso", notes: "Chocolate, hazelnut", price: "$15" },
          ].map((coffee) => (
            <div key={coffee.name} className="rounded-2xl bg-white/70 p-5">
              <div className="mb-4 aspect-[4/3] rounded-xl bg-gradient-to-br from-[#c8a27c] to-[#6b4226]" />
              <p className="font-medium">{coffee.name}</p>
              <p className="text-sm text-[#5b4636]">{coffee.notes}</p>
              <p className="mt-2 text-sm font-semibold">{coffee.price} · 250 g</p>
            </div>
          ))}
        </section>
      </main>
      <Script src="/widget.js" data-assistant={DEMO_ASSISTANT_ID} strategy="afterInteractive" />
    </div>
  );
}
