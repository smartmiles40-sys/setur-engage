"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Repeat, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { enrollLeadInCadence } from "@/lib/cadences";

export type EnrollOption = { id: string; name: string };

/**
 * Controle reutilizável para inscrever um lead numa cadência.
 * Pensado para ser embutido no detalhe do lead (Épico 2): passe o leadId
 * e a lista de cadências ativas. Usa a Server Action enrollLeadInCadence.
 */
export function EnrollLeadControl({
  leadId,
  cadences,
}: {
  leadId: string;
  cadences: EnrollOption[];
}) {
  const router = useRouter();
  const [cadenceId, setCadenceId] = React.useState(cadences[0]?.id ?? "");
  const [feedback, setFeedback] = React.useState<
    { ok: boolean; msg: string } | null
  >(null);
  const [pending, startTransition] = React.useTransition();

  if (cadences.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma cadência ativa disponível.
      </p>
    );
  }

  function onEnroll() {
    if (!cadenceId) return;
    setFeedback(null);
    startTransition(async () => {
      const result = await enrollLeadInCadence(leadId, cadenceId);
      if (result.ok) {
        setFeedback({ ok: true, msg: "Lead inscrito na cadência." });
        router.refresh();
      } else {
        setFeedback({ ok: false, msg: result.error });
      }
    });
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="enroll-cadence" className="text-xs text-muted-foreground">
        Inscrever em cadência
      </Label>
      <div className="flex items-center gap-2">
        <select
          id="enroll-cadence"
          value={cadenceId}
          onChange={(e) => setCadenceId(e.target.value)}
          className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {cadences.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Button onClick={onEnroll} disabled={pending} className="shrink-0">
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Repeat className="size-4" />
          )}
          Inscrever
        </Button>
      </div>
      {feedback && (
        <p
          aria-live="polite"
          className={
            feedback.ok ? "text-xs text-success" : "text-xs text-danger"
          }
        >
          {feedback.msg}
        </p>
      )}
    </div>
  );
}
