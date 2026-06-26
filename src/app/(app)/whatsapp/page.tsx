import { Suspense } from "react";
import { MessageCircle } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import {
  ConversationList,
  type ConversationSummary,
} from "@/components/whatsapp/conversation-list";
import {
  Conversation,
  type ConversationLead,
} from "@/components/whatsapp/conversation";
import { ChatappEmbed } from "@/components/whatsapp/chatapp-embed";
import { isLive } from "@/lib/whatsapp/chatapp";
import type { WaMessage } from "@/lib/database.types";

export const metadata = { title: "WhatsApp" };

type MessageWithLead = WaMessage & {
  lead: { id: string; name: string; company: string | null; phone: string | null } | null;
};

export default async function WhatsappPage({
  searchParams,
}: {
  searchParams: Promise<{ lead?: string }>;
}) {
  await requireProfile();
  const { lead: selectedLeadId } = await searchParams;
  const supabase = await createClient();

  let messages: MessageWithLead[] = [];
  try {
    const { data } = await supabase
      .from("wa_messages")
      .select(
        "id, lead_id, session_id, direction, body, media_url, external_message_id, status, created_at, lead:leads(id, name, company, phone)",
      )
      .not("lead_id", "is", null)
      .order("created_at", { ascending: true })
      .limit(500);
    messages = (data ?? []) as unknown as MessageWithLead[];
  } catch {
    // Banco ainda não configurado — inbox vazio.
  }

  // Agrupa por lead (a conversa é por lead).
  const byLead = new Map<string, MessageWithLead[]>();
  for (const m of messages) {
    if (!m.lead_id) continue;
    const arr = byLead.get(m.lead_id) ?? [];
    arr.push(m);
    byLead.set(m.lead_id, arr);
  }

  const summaries: ConversationSummary[] = [];
  for (const [leadId, msgs] of byLead) {
    const last = msgs[msgs.length - 1];
    const lead = last.lead;
    summaries.push({
      leadId,
      name: lead?.name ?? "Lead",
      company: lead?.company ?? null,
      phone: lead?.phone ?? null,
      lastBody: last.body,
      lastDirection: last.direction,
      lastAt: last.created_at,
      total: msgs.length,
    });
  }
  summaries.sort(
    (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime(),
  );

  // Conversa ativa: o ?lead= ou a mais recente.
  const activeLeadId =
    selectedLeadId && byLead.has(selectedLeadId)
      ? selectedLeadId
      : summaries[0]?.leadId ?? null;

  const activeMessages = activeLeadId ? (byLead.get(activeLeadId) ?? []) : [];
  const activeSummary = summaries.find((s) => s.leadId === activeLeadId) ?? null;
  const activeLead: ConversationLead | null = activeSummary
    ? {
        id: activeSummary.leadId,
        name: activeSummary.name,
        company: activeSummary.company,
        phone: activeSummary.phone,
      }
    : null;

  return (
    <div className="mx-auto flex h-full max-w-[1600px] flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <MessageCircle className="size-6 text-success" />
            WhatsApp
          </h1>
          <p className="text-sm text-muted-foreground">
            Inbox de conversas e caixa de entrada do ChatApp.
          </p>
        </div>
        <Badge variant={isLive() ? "success" : "warning"}>
          {isLive() ? "ChatApp · ao vivo" : "ChatApp · modo mock"}
        </Badge>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Lista de conversas */}
        <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card lg:col-span-3">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-medium">Conversas</p>
            <p className="text-xs text-muted-foreground">
              {summaries.length} {summaries.length === 1 ? "lead" : "leads"}
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <Suspense fallback={null}>
              <ConversationList items={summaries} />
            </Suspense>
          </div>
        </div>

        {/* Painel da conversa */}
        <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card lg:col-span-5">
          <Conversation lead={activeLead} messages={activeMessages} />
        </div>

        {/* Embed do ChatApp */}
        <div className="flex min-h-0 flex-col lg:col-span-4">
          <ChatappEmbed className="min-h-[400px] flex-1" />
        </div>
      </div>
    </div>
  );
}
