# Setur Engage — Especificação Técnica (v1)

> Rebuild do GrowthStation (GS) — sistema de gestão de SDRs.
> Objetivo: estável, rápido e nosso. Substituir o GS que dá erro e é instável.

## 1. Visão geral

Sistema multiusuário onde SDRs trabalham leads dentro de um pipeline, executam
atividades (ligação, WhatsApp, tarefas), seguem cadências, e a gestão tem
visibilidade total das atividades e métricas. Integra com Bitrix24 como CRM
fonte-da-verdade comercial.

## 2. Stack

- **Frontend/Backend:** Next.js 15 (App Router, Server Actions, Server Components)
- **UI:** TypeScript + Tailwind + shadcn/ui + framer-motion (padrão de polish do Bruno, sem "cara de IA")
- **Dados/Auth:** Supabase — Postgres, Row Level Security, Auth (email/senha), Realtime, Storage
- **Telefonia:** VoIP provider-agnostic, default **Telnyx** (softphone WebRTC no navegador) + gravação — custo ~metade do Twilio
- **WhatsApp:** **ChatApp** (já assinado, roda em WhatsApp Cloud API oficial) — embed via iFrame + webhook
- **CRM:** Bitrix24 REST (webhook de entrada)
- **Jobs:** agendador de cadências via pg_cron (Supabase) ou Vercel Cron
- **Deploy:** Vercel

## 3. Perfis e permissões (RLS)

- **SDR:** enxerga e trabalha apenas os próprios leads, atividades, tarefas e ligações.
- **Gestor:** enxerga tudo de todos os SDRs, dashboards agregados, metas, configurações.

Tudo aplicado via políticas RLS no Postgres (segurança no banco, não só na UI).

## 4. Modelo de dados (tabelas núcleo)

- **profiles** — id (=auth.users), nome, role (`sdr` | `gestor`), avatar, meta_mensal
- **pipelines** / **stages** — colunas configuráveis do Kanban (ordem, cor, tipo)
- **leads** — nome, empresa, telefone, email, origem, owner_id, stage_id, status,
  next_action_at, bitrix_lead_id, custom_fields(jsonb)
- **deals** — lead_id, valor, stage, status, bitrix_deal_id (conversão Lead→Negócio)
- **activities** — lead_id, user_id, type (`call`|`whatsapp`|`note`|`task`|`stage_change`|`email`),
  outcome, payload(jsonb), created_at  ← timeline única por lead
- **tasks** — lead_id, assignee_id, channel, title, due_at, status, cadence_step_id(nullable)
- **cadences** — nome, descrição, ativo
- **cadence_steps** — cadence_id, day_offset, channel (`call`|`whatsapp`|`task`), template, ordem
- **cadence_enrollments** — lead_id, cadence_id, current_step, status, next_due_at
- **calls** — lead_id, user_id, twilio_call_sid, direction, duration, recording_url, disposition, notes
- **wa_sessions** — instância, status (`qr`|`connected`|`disconnected`), número
- **wa_messages** — lead_id, direction, body, media_url, wa_message_id, status, created_at
- **integrations** — chaves/config por conta (bitrix webhook url, twilio, evolution) — só Gestor

Tipos TS gerados a partir do schema Supabase (`supabase gen types`).

## 5. Integrações (as partes que mais quebram — tratar com cuidado)

### 5.1 Telefonia (VoIP) — CRÍTICO — default **Telnyx**, camada provider-agnostic
- **Decisão:** hoje a telefonia vem embutida no GS; ao sair do GS precisamos de VoIP próprio, bom e barato. Escolhido **Telnyx** (~metade do custo do Twilio, SDK WebRTC com gravação, números BR, softphone de exemplo).
- **Camada provider-agnostic:** interface única (`getToken` / `placeCall` / `onRecording` / `disposition`) com adapter Telnyx. Permite trocar por provedor BR mais barato (Zadarma/Total IP) sem reescrever o módulo.
- Discador no navegador (Telnyx WebRTC SDK): clica no lead → liga com headset.
- Endpoint de **token** (server) para o softphone.
- **Gravação:** gravação ativada na call → webhook de status → grava `recording_url` na tabela `calls` → áudio acessível na timeline do lead (Gestor ouve/treina).
- Disposição pós-chamada: atendeu / caixa postal / agendou / sem interesse / callback + notas → vira `activity` do tipo `call`.
- **Bloqueio:** precisa de conta Telnyx (API key, Connection/SIP, número comprado) do Bruno. Overnight: construir adapter + modo sandbox/mock + `.env.example` documentado.

### 5.2 WhatsApp (ChatApp — já assinado, WhatsApp Cloud API oficial)
- **Decisão:** usar o ChatApp que a agência já assina. Roda em Cloud API oficial → estável, sem risco de ban (vantagem sobre Evolution/Z-API por QR).
- **Embed via iFrame:** conversa do ChatApp embedada no detalhe do lead / inbox do nosso sistema → SDR conversa sem sair do app (~1 dia de integração, conforme doc deles).
- **Webhook de saída do ChatApp → nosso sistema:** cada mensagem (entrada/saída/status) grava em `wa_messages` + `activity` do tipo `whatsapp` na timeline do lead → garante visibilidade pro Gestor.
- **REST API** do ChatApp (Messages/Channels) para envio programático em cadências; tier "Only API" com 50% off.
- **Bônus Bitrix:** ChatApp já tem integração nativa com Bitrix24 (de-risca parte do Épico 7).
- **Bloqueio:** precisa da API key/credenciais ChatApp + URL do webhook configurada. Overnight: construir embed + handler de webhook + modo mock; documentar setup.

### 5.3 Bitrix24 — modelo Leads → Negócios
- Webhook REST de entrada (mesma família que as LPs já usam: `crm.contact.add`, `crm.deal.add`).
- Sync: ao criar lead / mudar de estágio → empurra pro Bitrix; conversão Lead→Negócio mapeada.
- **Reaproveitar** o padrão de integração que já existe nas LPs do Setur Tráfego/Unificado (inspecionar essas pastas).
- **Bloqueio:** precisa da URL do webhook Bitrix do Bruno. Overnight: client + mapeamento + modo dry-run.

## 6. Realtime
- Kanban e feed de atividades atualizam ao vivo (Supabase Realtime) — vários SDRs e o Gestor veem mudanças sem refresh.

## 7. Não-objetivos do v1
- E-mail (entra fase 2, arquitetura deixa plugável).
- App mobile nativo (web responsivo cobre).
- Discador preditivo/automático em massa (v1 é click-to-call com gravação).
