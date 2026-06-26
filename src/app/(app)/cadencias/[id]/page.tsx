import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireGestor } from "@/lib/auth";
import { getCadenceWithSteps } from "@/lib/cadences";
import { CadenceBuilder } from "@/components/cadences/cadence-builder";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Editar cadência" };

export default async function EditarCadenciaPage(props: {
  params: Promise<{ id: string }>;
}) {
  await requireGestor();
  const { id } = await props.params;

  const cadence = await getCadenceWithSteps(id);
  if (!cadence) notFound();

  const steps = cadence.cadence_steps.map((s, i) => ({
    uid: `existing-${s.id}-${i}`,
    day_offset: s.day_offset,
    channel: s.channel,
    template: s.template ?? "",
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/cadencias"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Cadências
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Editar cadência
        </h1>
        <p className="text-sm text-muted-foreground">
          Ajuste os passos e a ordem. Salvar substitui a sequência atual.
        </p>
      </div>

      <Card>
        <CardContent className="pt-5">
          <CadenceBuilder
            mode="edit"
            cadenceId={cadence.id}
            initial={{
              name: cadence.name,
              description: cadence.description ?? "",
              active: cadence.active,
              steps,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
