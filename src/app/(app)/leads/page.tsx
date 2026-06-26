import Link from "next/link";
import { Plus } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { getProspeccaoData } from "@/lib/leads";
import { LeadsView } from "@/components/leads/leads-view";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Prospecção" };

export default async function LeadsPage() {
  const profile = await requireProfile();
  const { stages, leads, owners } = await getProspeccaoData();
  const isGestor = profile.role === "gestor";

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Prospecção</h1>
          <p className="text-sm text-muted-foreground">
            {isGestor
              ? "Pipeline de toda a equipe de SDRs."
              : "Trabalhe seus leads pelo funil."}
          </p>
        </div>
        <Link
          href="/leads/novo"
          className={buttonVariants({ variant: "primary" })}
        >
          <Plus className="size-4" />
          Novo lead
        </Link>
      </div>

      {stages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card py-16 text-center">
          <p className="text-sm font-medium text-foreground">
            Nenhum estágio configurado.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Rode o seed do banco (ver README) para popular o pipeline.
          </p>
        </div>
      ) : (
        <LeadsView
          stages={stages}
          leads={leads}
          owners={owners}
          showOwner={isGestor}
        />
      )}
    </div>
  );
}
