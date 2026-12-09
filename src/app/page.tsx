import Link from "next/link";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

// Placeholder home page. The full landing page is built in stage 4.
export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
        <Logo />
        <nav className="flex items-center gap-2">
          <Button variant="ghost" size="sm" render={<Link href="/login" />}>
            Sign in
          </Button>
          <Button size="sm" render={<Link href="/signup" />}>
            Get started
          </Button>
        </nav>
      </header>
      <main className="mx-auto grid w-full max-w-3xl flex-1 content-center gap-6 px-4 py-16 text-center">
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          An AI assistant that answers your customers from your own documents
        </h1>
        <p className="text-lg text-balance text-muted-foreground">
          Upload your FAQ, price list or policies. Add one line of code to your website. Customers
          get answers in seconds, and you get the questions you didn&apos;t answer yet as leads.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="lg" render={<Link href="/demo" />}>
            See the live demo
          </Button>
          <Button size="lg" variant="outline" render={<Link href="/signup" />}>
            Create your assistant
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Portfolio project · not a real company</p>
      </main>
    </div>
  );
}
