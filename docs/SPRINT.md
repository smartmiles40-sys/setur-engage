# Setur Engage — Sprint 1 (build da madrugada)

> Modo: **fundação sólida**. Construir schema, auth, layout e módulos navegáveis
> com dados de teste. Integrações construídas até o ponto de "precisa das chaves do Bruno".
> Agentes trabalham em paralelo APÓS a fundação (Épicos 0 e 1) estar pronta.

## Ordem de execução e paralelismo

```
SERIAL (base — tem que vir primeiro):
  Épico 0  Fundação do projeto
  Épico 1  Schema + RLS + seed

PARALELO (compartilham o schema):
  Épico 2  Prospecção (Kanban + Lista + Detalhe)
  Épico 3  Atividades + Dashboard
  Épico 4  Cadências

PARALELO (integrações — param em "precisa das chaves"):
  Épico 5  Telefonia (Twilio)        ← mais crítico
  Épico 6  WhatsApp (Evolution/Z-API)
  Épico 7  Bitrix24 (Leads → Negócios)

FINAL:
  Épico 8  Polish, responsivo, QA, docs
```

---

## Épico 0 — Fundação do projeto  *(serial, primeiro)*
- [ ] Scaffold Next.js 15 + TS + Tailwind + shadcn/ui
- [ ] Projeto Supabase + `.env.local` / `.env.example` + cliente server/browser
- [ ] Tooling de migrations (supabase CLI) e geração de tipos
- [ ] Auth Supabase (email/senha), middleware de proteção de rotas
- [ ] App shell: sidebar com navegação ciente de role, header, troca de tema
- [ ] Tokens de design (paleta restrita, tipografia com drama — padrão Bruno, anti-"cara de IA")
- [ ] README inicial + script `dev`/`build`

## Épico 1 — Schema + RLS + seed  *(serial, segundo)*
- [ ] Migrations de todas as tabelas do SPEC §4
- [ ] Políticas RLS: SDR vê o próprio, Gestor vê tudo
- [ ] Seed realista: 2 SDRs + 1 Gestor, ~40 leads em vários estágios, atividades, tarefas, 1 cadência
- [ ] Tipos TS gerados e exportados

## Épico 2 — Prospecção  *(paralelo)*
- [ ] Kanban com drag-drop entre estágios (Realtime)
- [ ] Visão Lista/Tabela com filtros (dono, estágio, próxima ação)
- [ ] Detalhe do lead (drawer/página): infos + timeline de atividades + ações rápidas (ligar, WhatsApp, criar tarefa, nota)
- [ ] Criar/editar lead
- [ ] Mudança de estágio gera `activity` automática

## Épico 3 — Atividades + Dashboard  *(paralelo)*
- [ ] Componente de timeline de atividades (reuso no detalhe do lead)
- [ ] Serviço de log: toda ação grava uma `activity`
- [ ] Dashboard Gestor: atividades por SDR, ligações feitas, funil de conversão, progresso de meta
- [ ] Dashboard SDR: minhas tarefas de hoje, meus números
- [ ] Filtros por período

## Épico 4 — Cadências  *(paralelo)*
- [ ] Construtor de cadência (passos: dia, canal, template)
- [ ] Inscrever lead em cadência
- [ ] Agendador: gera `tasks` quando vencem (pg_cron / Vercel Cron)
- [ ] Fila "Hoje" do SDR — trabalhar a lista de tarefas vencidas

## Épico 5 — Telefonia (Telnyx, provider-agnostic)  *(paralelo, para em "precisa das chaves")*
- [ ] Interface de provider (`getToken`/`placeCall`/`onRecording`/`disposition`) + adapter Telnyx
- [ ] Doc de setup Telnyx + `.env.example` (API key, Connection/SIP, número)
- [ ] Endpoint de token do softphone
- [ ] Componente softphone no navegador (Telnyx WebRTC SDK): discar, mudo, desligar, receber
- [ ] UI de disposição pós-chamada → grava `call` + `activity`
- [ ] Gravação: ativar na call + webhook de status → `recording_url` + player na timeline
- [ ] Log de ligações
- [ ] **Modo sandbox/mock** enquanto não há credenciais

## Épico 6 — WhatsApp (ChatApp — embed + webhook)  *(paralelo, para em "precisa das chaves")*
- [ ] Embed do ChatApp via iFrame no detalhe do lead / inbox
- [ ] Handler do webhook de saída do ChatApp → grava `wa_messages` + `activity` → Realtime
- [ ] Enviar mensagem via REST API do ChatApp (para cadências)
- [ ] Mapear conversa ↔ lead (telefone/identificador)
- [ ] **Modo mock** enquanto não há API key do ChatApp

## Épico 7 — Bitrix24  *(paralelo, para em "precisa da URL do webhook")*
- [ ] Inspecionar integração existente nas LPs (Setur Tráfego/Unificado) e reaproveitar padrão
- [ ] Client Bitrix REST + mapeamento Lead → Negócio
- [ ] Sync na criação de lead e na mudança de estágio
- [ ] **Modo dry-run** enquanto não há URL

## Épico 8 — Polish + QA + Docs  *(final)*
- [ ] Transições/micro-interações (padrão motion-designer)
- [ ] Responsivo / mobile
- [ ] Estados de erro, loading, vazio
- [ ] README completo + guias de setup de cada integração + `.env.example`
- [ ] Checklist de QA

---

## Bloqueios que precisam do Bruno (de manhã)
1. **Telnyx:** criar conta, API key, Connection/SIP, comprar número BR.
2. **ChatApp:** API key + URL do webhook de saída configurada (conta já assinada).
3. **Bitrix24:** URL do webhook REST de entrada (ChatApp já tem integração nativa — pode encurtar).
4. **Supabase:** confirmar projeto/credenciais (posso criar estrutura local e você pluga).

Até essas chaves chegarem, todo módulo de integração roda em **mock/sandbox**,
com `.env.example` e guia de setup prontos pra você só colar as chaves.
```
