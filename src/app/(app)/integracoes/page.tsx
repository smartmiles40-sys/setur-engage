import { Phone, MessageCircle, Building2, CheckCircle2, CircleDashed } from "lucide-react";
import { requireGestor } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Integrações" };

type IntegrationCard = {
  key: string;
  name: string;
  desc: string;
  icon: typeof Phone;
  configured: boolean;
  needs: string;
};

export default async function IntegracoesPage() {
  await requireGestor();

  const mode = process.env.INTEGRATIONS_MODE ?? "mock";

  // Status derivado da presença das variáveis de ambiente (server-side).
  const items: IntegrationCard[] = [
    {
      key: "telnyx",
      name: "Telnyx — Telefonia",
      desc: "Discador no navegador + gravação de ligações.",
      icon: Phone,
      configured: Boolean(process.env.TELNYX_API_KEY),
      needs: "API key, número BR e webhook de status.",
    },
    {
      key: "chatapp",
      name: "ChatApp — WhatsApp",
      desc: "Conversas embutidas + registro na timeline (Cloud API oficial).",
      icon: MessageCircle,
      configured: Boolean(process.env.CHATAPP_API_TOKEN),
      needs: "API token, license e URL do widget.",
    },
    {
      key: "bitrix",
      name: "Bitrix24 — CRM",
      desc: "Sincronização Leads → Negócios.",
      icon: Building2,
      configured: Boolean(process.env.BITRIX_WEBHOOK_URL),
      needs: "URL do webhook REST de entrada.",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Integrações</h1>
          <p className="text-sm text-muted-foreground">
            Conecte telefonia, WhatsApp e CRM.
          </p>
        </div>
        <Badge variant={mode === "live" ? "success" : "warning"}>
          modo: {mode}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <Card key={it.key}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </span>
                  {it.configured ? (
                    <Badge variant="success">
                      <CheckCircle2 className="size-3" /> Conectado
                    </Badge>
                  ) : (
                    <Badge variant="default">
                      <CircleDashed className="size-3" /> Pendente
                    </Badge>
                  )}
                </div>
                <CardTitle className="mt-2">{it.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{it.desc}</p>
                {!it.configured && (
                  <p className="mt-3 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                    Falta: {it.needs}
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
