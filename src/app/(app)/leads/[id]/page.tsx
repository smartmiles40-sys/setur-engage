import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Phone,
  Mail,
  Tag,
  Pencil,
  Clock,
} from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { getLeadDetail, STAGE_FALLBACK_COLOR } from "@/lib/leads";
import { ActivityTimeline } from "@/components/activities/activity-timeline";
import { QuickActions } from "@/components/leads/quick-actions";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Lead" };

const STATUS_META: Record<
  string,
  { label: string; variant: "default" | "success" | "danger" | "primary" }
> = {
  ativo: { label: "Ativo", variant: "primary" },
  ganho: { label: "Ganho", variant: "success" },
  perdido: { label: "Perdido", variant: "danger" },
  descartado: { label: "Descartado", variant: "default" },
};

const dtf = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function LeadDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  await requireProfile();
  const lead = await getLeadDetail(id);
  if (!lead) notFound();

  const status = STATUS_META[lead.status] ?? STATUS_META.ativo;
  const stageColor = lead.stage?.color ?? STAGE_FALLBACK_COLOR;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        href="/leads"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Prospecção
      </Link>

      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar name={lead.name} className="size-12 text-base" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {lead.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge variant={status.variant}>{status.label}</Badge>
              {lead.stage && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: stageColor }}
                  />
                  {lead.stage.name}
                </span>
              )}
            </div>
          </div>
        </div>
        <Link
          href={`/leads/${lead.id}/editar`}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-input bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent"
        >
          <Pencil className="size-4" />
          Editar
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Coluna esquerda: dados + ações */}
        <div className="space-y-5 lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Dados</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <DataRow icon={Building2} label="Empresa" value={lead.company} />
              <DataRow icon={Phone} label="Telefone" value={lead.phone} />
              <DataRow icon={Mail} label="E-mail" value={lead.email} />
              <DataRow icon={Tag} label="Origem" value={lead.source} />
              <DataRow
                icon={Clock}
                label="Próxima ação"
                value={
                  lead.next_action_at
                    ? dtf.format(new Date(lead.next_action_at))
                    : null
                }
              />
              <div className="flex items-center gap-3 pt-1">
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                  {lead.owner ? (
                    <Avatar
                      name={lead.owner.full_name}
                      src={lead.owner.avatar_url}
                      className="size-8"
                    />
                  ) : (
                    "?"
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Dono</p>
                  <p className="truncate font-medium">
                    {lead.owner?.full_name ?? "Sem dono"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ações rápidas</CardTitle>
            </CardHeader>
            <CardContent>
              <QuickActions leadId={lead.id} />
            </CardContent>
          </Card>
        </div>

        {/* Coluna direita: timeline */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Timeline de atividades</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline leadId={lead.id} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function DataRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-medium text-foreground">
          {value ?? <span className="text-muted-foreground">—</span>}
        </p>
      </div>
    </div>
  );
}
