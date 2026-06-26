import { requireGestor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import type { Profile } from "@/lib/database.types";

export const metadata = { title: "Equipe" };

export default async function EquipePage() {
  await requireGestor();
  const supabase = await createClient();

  let team: Profile[] = [];
  try {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .order("role")
      .order("full_name");
    team = (data ?? []) as Profile[];
  } catch {
    // banco ainda não configurado
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Equipe</h1>
        <p className="text-sm text-muted-foreground">
          SDRs e gestores com acesso ao Setur Engage.
        </p>
      </div>

      <Card className="divide-y divide-border">
        {team.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Nenhum usuário ainda. Rode <code className="font-mono">npm run seed</code>.
          </p>
        ) : (
          team.map((m) => (
            <div key={m.id} className="flex items-center gap-3 p-4">
              <Avatar name={m.full_name} src={m.avatar_url} className="size-9" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{m.full_name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {m.email}
                </p>
              </div>
              {m.role === "sdr" && m.meta_mensal > 0 && (
                <span className="hidden text-xs text-muted-foreground sm:block">
                  Meta: {m.meta_mensal}/mês
                </span>
              )}
              <Badge variant={m.role === "gestor" ? "primary" : "default"}>
                {m.role === "gestor" ? "Gestor" : "SDR"}
              </Badge>
              {!m.active && <Badge variant="danger">Inativo</Badge>}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
