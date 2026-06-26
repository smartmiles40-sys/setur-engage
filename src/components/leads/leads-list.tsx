"use client";

import { useRouter } from "next/navigation";
import { Building2, Clock } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { STAGE_FALLBACK_COLOR, type LeadWithOwner, type StageLite } from "@/lib/leads-types";

const dtf = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });

function nextAction(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const t = new Date(d);
  t.setHours(0, 0, 0, 0);
  const days = Math.round((t.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { label: "Atrasado", overdue: true };
  if (days === 0) return { label: "Hoje", overdue: false };
  if (days === 1) return { label: "Amanhã", overdue: false };
  return { label: dtf.format(d), overdue: false };
}

export function LeadsList({
  leads,
  stages,
  showOwner,
}: {
  leads: LeadWithOwner[];
  stages: StageLite[];
  showOwner: boolean;
}) {
  const router = useRouter();
  const stageById = new Map(stages.map((s) => [s.id, s]));

  if (leads.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card py-16 text-center">
        <p className="text-sm text-muted-foreground">
          Nenhum lead encontrado com os filtros atuais.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-3 font-medium">Lead</th>
            <th className="hidden px-4 py-3 font-medium sm:table-cell">
              Empresa
            </th>
            {showOwner && (
              <th className="hidden px-4 py-3 font-medium md:table-cell">
                Dono
              </th>
            )}
            <th className="px-4 py-3 font-medium">Estágio</th>
            <th className="px-4 py-3 font-medium">Próxima ação</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => {
            const stage = lead.stage_id ? stageById.get(lead.stage_id) : null;
            const na = nextAction(lead.next_action_at);
            return (
              <tr
                key={lead.id}
                onClick={() => router.push(`/leads/${lead.id}`)}
                className="cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-accent"
              >
                <td className="px-4 py-3">
                  <p className="font-medium text-foreground">{lead.name}</p>
                  {lead.phone && (
                    <p className="text-xs text-muted-foreground">
                      {lead.phone}
                    </p>
                  )}
                </td>
                <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">
                  {lead.company ? (
                    <span className="flex items-center gap-1">
                      <Building2 className="size-3.5 shrink-0" />
                      {lead.company}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                {showOwner && (
                  <td className="hidden px-4 py-3 md:table-cell">
                    {lead.owner ? (
                      <span className="flex items-center gap-2">
                        <Avatar
                          name={lead.owner.full_name}
                          src={lead.owner.avatar_url}
                          className="size-6"
                        />
                        <span className="text-muted-foreground">
                          {lead.owner.full_name}
                        </span>
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td className="px-4 py-3">
                  {stage ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
                      <span
                        className="size-2 rounded-full"
                        style={{
                          backgroundColor: stage.color ?? STAGE_FALLBACK_COLOR,
                        }}
                      />
                      {stage.name}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {na ? (
                    <Badge
                      variant={na.overdue ? "danger" : "outline"}
                      className={cn(!na.overdue && "font-normal")}
                    >
                      <Clock className="size-3" />
                      {na.label}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
