import { Download, Trash2 } from "lucide-react";
import type { Metadata } from "next";

import { Button, buttonVariants } from "@/components/ui/button";
import { getSiteUrl } from "@/lib/env";
import { formatDateTime } from "@/lib/format";
import { getMyAssistant } from "@/server/dashboard";
import { createClient } from "@/server/supabase";

import { revokeApiKey } from "./actions";
import { CreateKeyForm } from "./client";

export const metadata: Metadata = { title: "Chrome extension" };

export default async function ExtensionPage() {
  await getMyAssistant();
  const supabase = await createClient();
  const { data: keys } = await supabase
    .from("api_keys")
    .select("id, name, key_prefix, created_at, last_used_at")
    .order("created_at", { ascending: false });
  const siteUrl = getSiteUrl();

  return (
    <div className="grid max-w-3xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Chrome extension</h1>
        <p className="text-sm text-muted-foreground">
          Add any web page to your knowledge base in one click: your delivery terms, a product page,
          a post from your blog. Saving the same page again updates it.
        </p>
      </div>

      <section className="grid gap-4 rounded-xl border p-4" aria-labelledby="install-heading">
        <h2 id="install-heading" className="font-medium">
          Install the extension
        </h2>
        <ol className="grid list-decimal gap-2 pl-5 text-sm">
          <li>
            Download the extension and unzip it.
            <div className="mt-2">
              <a
                href="/downloads/replyline-extension.zip"
                download
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Download aria-hidden /> Download for Chrome (.zip)
              </a>
            </div>
          </li>
          <li>
            Open{" "}
            <code className="rounded bg-muted px-1 font-mono text-xs">chrome://extensions</code> and
            turn on <strong>Developer mode</strong> (top right).
          </li>
          <li>
            Click <strong>Load unpacked</strong> and choose the unzipped{" "}
            <code className="rounded bg-muted px-1 font-mono text-xs">replyline-extension</code>{" "}
            folder.
          </li>
        </ol>
        <p className="text-xs text-muted-foreground">
          The extension isn&apos;t in the Chrome Web Store yet, so Chrome installs it in developer
          mode. It reads a page only when you click its icon, and sends it only to your Replyline.
        </p>
      </section>

      <section className="grid gap-4 rounded-xl border p-4" aria-labelledby="connect-heading">
        <div>
          <h2 id="connect-heading" className="font-medium">
            Connect it to your account
          </h2>
          <p className="text-sm text-muted-foreground">
            Create a key, then paste it in the extension settings (they open when you first click
            the extension icon).
          </p>
        </div>
        <CreateKeyForm siteUrl={siteUrl} />
      </section>

      <section aria-labelledby="keys-heading">
        <h2 id="keys-heading" className="mb-3 font-medium">
          Keys ({keys?.length ?? 0})
        </h2>
        {keys?.length ? (
          <ul className="divide-y rounded-xl border">
            {keys.map((key) => (
              <li key={key.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{key.name}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">{key.key_prefix}…</span> · created{" "}
                    {formatDateTime(key.created_at)} ·{" "}
                    {key.last_used_at
                      ? `last used ${formatDateTime(key.last_used_at)}`
                      : "not used yet"}
                  </p>
                </div>
                <form action={revokeApiKey}>
                  <input type="hidden" name="id" value={key.id} />
                  <Button type="submit" variant="ghost" size="sm" aria-label={`Revoke ${key.name}`}>
                    <Trash2 aria-hidden /> Revoke
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No keys yet. Create one above to connect the extension.
          </p>
        )}
      </section>
    </div>
  );
}
