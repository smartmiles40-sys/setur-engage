import Link from "next/link";
import { Plus, Repeat } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { listCadences } from "@/lib/cadences";
import { CadenceCard } from "@/components/cadences/cadence-card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Cadências" };

export default async function CadenciasPage() {
  const profile = await requireProfile();
  const canManage = profile.role === "gestor";
  const cadences = await listCadences();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cadências</h1>
          <p className="text-sm text-muted-foreground">
            Sequências de toques (ligação, WhatsApp, tarefa) que geram a fila
            dos SDRs automaticamente.
          </p>
        </div>
        {canManage && (
          <Link
            href="/cadencias/nova"
            className={cn(buttonVariants({ variant: "primary" }))}
          >
            <Plus className="size-4" /> Nova cadência
          </Link>
        )}
      </div>

      {cadences.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-border bg-card py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
            <Repeat className="size-6" />
          </span>
          <p className="mt-4 text-sm font-medium">Nenhuma cadência ainda</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {canManage
              ? "Crie a primeira cadência para padronizar a sequência de contatos da equipe."
              : "A gestão ainda não cadastrou cadências."}
          </p>
          {canManage && (
            <Link
              href="/cadencias/nova"
              className={cn(buttonVariants({ variant: "primary" }), "mt-4")}
            >
              <Plus className="size-4" /> Criar cadência
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cadences.map((c) => (
            <CadenceCard key={c.id} cadence={c} canManage={canManage} />
          ))}
        </div>
      )}
    </div>
  );
}
