import { Phone, MessageCircle, CheckSquare, type LucideIcon } from "lucide-react";
import type { CadenceChannel } from "@/lib/database.types";

export type ChannelMeta = {
  label: string;
  icon: LucideIcon;
  /** classe de cor para o ícone/realce (token, sem cor crua) */
  tone: string;
};

export const CHANNEL_META: Record<CadenceChannel, ChannelMeta> = {
  call: { label: "Ligação", icon: Phone, tone: "text-primary" },
  whatsapp: { label: "WhatsApp", icon: MessageCircle, tone: "text-success" },
  task: { label: "Tarefa", icon: CheckSquare, tone: "text-warning" },
};

export const CHANNEL_ORDER: CadenceChannel[] = ["call", "whatsapp", "task"];
