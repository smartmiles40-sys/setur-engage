import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireGestor } from "@/lib/auth";
import { CadenceBuilder } from "@/components/cadences/cadence-builder";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Nova cadência" };

export default async function NovaCadenciaPage() {
  await requireGestor();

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
          Nova cadência
        </h1>
        <p className="text-sm text-muted-foreground">
          Defina o nome e a sequência de passos. O agendador gera as tarefas
          conforme o offset de dias.
        </p>
      </div>

      <Card>
        <CardContent className="pt-5">
          <CadenceBuilder mode="create" />
        </CardContent>
      </Card>
    </div>
  );
}
