import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { getStages, getOwners } from "@/lib/leads";
import { LeadForm } from "@/components/leads/lead-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Novo lead" };

export default async function NovoLeadPage() {
  const profile = await requireProfile();
  const isGestor = profile.role === "gestor";
  const [stages, owners] = await Promise.all([
    getStages(),
    isGestor ? getOwners() : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link
        href="/leads"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Prospecção
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Novo lead</CardTitle>
        </CardHeader>
        <CardContent>
          <LeadForm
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
