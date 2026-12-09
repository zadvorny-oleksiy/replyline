import type { Metadata } from "next";

import { getSiteUrl } from "@/lib/env";
import { getMyAssistant } from "@/server/dashboard";

import { SettingsAndPreview } from "./preview";

export const metadata: Metadata = { title: "Widget & settings" };

export default async function SettingsPage() {
  const assistant = await getMyAssistant();
  const snippet = `<script src="${getSiteUrl()}/widget.js" data-assistant="${assistant.id}" defer></script>`;
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Widget & settings</h1>
        <p className="text-sm text-muted-foreground">
          How the chat looks and how to put it on your site.
        </p>
      </div>
      <SettingsAndPreview
        assistantId={assistant.id}
        snippet={snippet}
        initial={{
          name: assistant.name,
          greeting: assistant.greeting,
          accentColor: assistant.accent_color,
          instructions: assistant.instructions,
        }}
      />
    </div>
  );
}
