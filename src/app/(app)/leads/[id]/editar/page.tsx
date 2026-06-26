import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { getLeadDetail, getStages, getOwners } from "@/lib/leads";
import { LeadForm } from "@/components/leads/lead-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Editar lead" };

export default async function EditarLeadPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const profile = await requireProfile();
  const isGestor = profile.role === "gestor";

  const [lead, stages, owners] = await Promise.all([
    getLeadDetail(id),
    getStages(),
    isGestor ? getOwners() : Promise.resolve([]),
  ]);

  if (!lead) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link
        href={`/leads/${id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Voltar ao lead
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Editar lead</CardTitle>
        </CardHeader>
        <CardContent>
          <LeadForm
            lead={lead}
            stages={stages}
            owners={owners}
            canChooseOwner={isGestor}
            currentUserId={profile.id}
          />
        </CardContent>
      </Card>
    </div>
  );
}
