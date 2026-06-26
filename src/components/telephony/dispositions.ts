import type { CallDisposition } from "@/lib/database.types";

/** Rótulos PT-BR e tom de badge por disposição (SPEC §5.1). */
export const DISPOSITION_META: Record<
  CallDisposition,
  { label: string; tone: "success" | "warning" | "danger" | "primary" | "default" }
> = {
  atendeu: { label: "Atendeu", tone: "success" },
  agendou: { label: "Agendou", tone: "success" },
  callback: { label: "Retornar", tone: "warning" },
  caixa_postal: { label: "Caixa postal", tone: "default" },
  nao_atendeu: { label: "Não atendeu", tone: "default" },
  sem_interesse: { label: "Sem interesse", tone: "danger" },
  numero_errado: { label: "Número errado", tone: "danger" },
};

/** Ordem de exibição dos botões de disposição. */
export const DISPOSITION_ORDER: CallDisposition[] = [
  "atendeu",
  "agendou",
  "callback",
  "caixa_postal",
  "nao_atendeu",
  "sem_interesse",
  "numero_errado",
];

/** Formata segundos como mm:ss. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
