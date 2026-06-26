# Setur Engage

Rebuild do GrowthStation — **command center comercial** para gestão de SDRs da Setur.
Prospecção, ligações, cadências e visibilidade total da operação, num só lugar e estável.

> Stack: **Next.js 16** (App Router) · **Supabase** (Postgres + Auth + Realtime + Storage) ·
> **Tailwind v4** · TypeScript. Telefonia **Telnyx**, WhatsApp **ChatApp**, CRM **Bitrix24**.
> Veja [docs/SPEC.md](docs/SPEC.md) e [docs/SPRINT.md](docs/SPRINT.md).

---

## 🚀 Subir o projeto (de manhã)

### 1. Dependências
```bash
npm install
```

### 2. Supabase
Crie um projeto em [supabase.com](https://supabase.com) (ou rode local com a CLI).
Copie `.env.example` → `.env.local` e preencha:

```bash
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...   # só servidor
```

### 3. Migrations (cria o schema + RLS)
Com a Supabase CLI apontando pro projeto:
```bash
npx supabase db push        # aplica supabase/migrations no banco remoto
# ou, em ambiente local:
npx supabase db reset       # aplica migrations + supabase/seed.sql
```

### 4. Seed de demonstração (usuários + leads + atividades)
```bash
npm run seed
```
Cria:
- **Gestor:** `gestor@seturengage.com` / `engage123`
- **SDR:** `sdr1@seturengage.com` · `sdr2@seturengage.com` / `engage123`
- ~36 leads no Kanban, atividades, tarefas de hoje e a cadência "Prospecção padrão".

### 5. Rodar
```bash
npm run dev      # http://localhost:3000
```

---

## 🧱 Arquitetura

```
src/
  app/
    (app)/          rotas protegidas (shell com sidebar+header)
      layout.tsx    exige login (requireProfile)
      page.tsx      Dashboard (scoped por RLS)
    login/          login público (Server Actions)
    layout.tsx      root (fontes, pt-BR)
  components/
    app/            sidebar, header, user-menu, logo, stat-card
    ui/             kit base (button, card, badge, avatar, input, label)
  lib/
    supabase/       server.ts · client.ts · middleware.ts (renova sessão)
    auth.ts         requireProfile / requireGestor
    database.types.ts  tipos do schema
  proxy.ts          Next 16: substitui middleware.ts — protege rotas
supabase/
  migrations/       schema + RLS
  seed.sql          pipeline + estágios
scripts/seed.mjs    seed de demonstração (usuários/leads via Admin API)
```

### Permissões (RLS)
Segurança no banco, não só na UI:
- **SDR** enxerga/trabalha apenas os próprios leads, atividades, tarefas, ligações.
- **Gestor** enxerga tudo. Helpers `is_gestor()` e `can_access_lead()`.

### Notas Next 16 (breaking changes já aplicados)
- `middleware.ts` → **`proxy.ts`** (runtime Node).
- `cookies()` / `headers()` são **async** (sempre `await`).
- `params` / `searchParams` viraram **Promise**.
- Turbopack por padrão; ESLint flat config; `next lint` removido (use `eslint`).
- Autorização também é checada nas Server Actions — RLS é a última linha.

---

## 🔌 Integrações (mock até as chaves chegarem)

`INTEGRATIONS_MODE=mock` (default) deixa os módulos navegáveis sem credenciais.
Troque para `live` e preencha o `.env.local` quando tiver:

| Integração | O que falta | Env |
|---|---|---|
| **Telnyx** (telefonia + gravação) | conta, API key, nº BR | `TELNYX_*` |
| **ChatApp** (WhatsApp, embed + webhook) | API token/license | `CHATAPP_*` |
| **Bitrix24** (Leads → Negócios) | URL do webhook REST | `BITRIX_WEBHOOK_URL` |

Webhooks esperados: `/api/telnyx/webhook`, `/api/chatapp/webhook`, `/api/bitrix/webhook`.

---

## 📋 Scripts
| Comando | Ação |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção |
| `npm run typecheck` | checagem de tipos |
| `npm run seed` | popula dados de demonstração |
| `npm run db:push` | aplica migrations no Supabase |
| `npm run db:types` | regenera `database.types.ts` do schema |
