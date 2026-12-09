import type { Metadata } from "next";
import Link from "next/link";

import { formatDateTime } from "@/lib/format";
import { getMyAssistant } from "@/server/dashboard";
import { createClient } from "@/server/supabase";

export const metadata: Metadata = { title: "Leads" };

export default async function LeadsPage() {
  await getMyAssistant();
  const supabase = await createClient();
  const { data: leads } = await supabase
    .from("leads")
    .select("id, name, contact, note, conversation_id, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Leads</h1>
        <p className="text-sm text-muted-foreground">
          Visitors who left their contact in the chat. Reply to them directly.
        </p>
      </div>
      {leads?.length ? (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="p-3 font-medium">
                  Name
                </th>
                <th scope="col" className="p-3 font-medium">
                  Contact
                </th>
                <th scope="col" className="p-3 font-medium">
                  Message
                </th>
                <th scope="col" className="p-3 font-medium">
                  When
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td className="p-3 font-medium">{lead.name}</td>
                  <td className="p-3">{lead.contact}</td>
                  <td className="max-w-xs p-3 text-muted-foreground">{lead.note || "—"}</td>
                  <td className="p-3 whitespace-nowrap text-muted-foreground">
                    {lead.conversation_id ? (
                      <Link
                        href={`/dashboard/conversations/${lead.conversation_id}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {formatDateTime(lead.created_at)}
                      </Link>
                    ) : (
                      formatDateTime(lead.created_at)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No leads yet. When the assistant can&apos;t answer, it invites visitors to leave a
          contact.
        </p>
      )}
    </div>
  );
}
