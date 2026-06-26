-- Setur Engage — Schema inicial (SPEC §4)
-- Gestão de SDRs: leads em pipeline, atividades, cadências, telefonia, whatsapp.

create extension if not exists "pgcrypto";

-- ─────────────────────────────────────────────────────────────
-- ENUMS
-- ─────────────────────────────────────────────────────────────
create type user_role        as enum ('sdr', 'gestor');
create type lead_status       as enum ('ativo', 'ganho', 'perdido', 'descartado');
create type activity_type     as enum ('call', 'whatsapp', 'note', 'task', 'stage_change', 'email');
create type task_channel      as enum ('call', 'whatsapp', 'task', 'email');
create type task_status       as enum ('pendente', 'concluida', 'cancelada');
create type call_direction    as enum ('outbound', 'inbound');
create type call_disposition  as enum ('atendeu','caixa_postal','nao_atendeu','agendou','sem_interesse','callback','numero_errado');
create type wa_direction      as enum ('inbound', 'outbound');
create type cadence_channel   as enum ('call', 'whatsapp', 'task');
create type enrollment_status as enum ('ativa', 'pausada', 'concluida', 'cancelada');

-- ─────────────────────────────────────────────────────────────
-- HELPERS (updated_at)
-- ─────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

-- ─────────────────────────────────────────────────────────────
-- PROFILES (espelho de auth.users)
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  email       text,
  role        user_role not null default 'sdr',
  avatar_url  text,
  meta_mensal int not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Cria profile automaticamente quando um usuário é criado no Auth
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'sdr')
  )
  on conflict (id) do nothing;
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- PIPELINES & STAGES (colunas do Kanban)
-- ─────────────────────────────────────────────────────────────
create table public.pipelines (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.stages (
  id          uuid primary key default gen_random_uuid(),
  pipeline_id uuid not null references public.pipelines(id) on delete cascade,
  name        text not null,
  position    int not null,
  color       text default '#64748b',
  is_won      boolean not null default false,
  is_lost     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on public.stages (pipeline_id, position);

-- ─────────────────────────────────────────────────────────────
-- LEADS
-- ─────────────────────────────────────────────────────────────
create table public.leads (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  company        text,
  phone          text,
  email          text,
  source         text,
  owner_id       uuid references public.profiles(id) on delete set null,
  pipeline_id    uuid references public.pipelines(id) on delete set null,
  stage_id       uuid references public.stages(id) on delete set null,
  status         lead_status not null default 'ativo',
  next_action_at timestamptz,
  bitrix_lead_id text,
  custom_fields  jsonb not null default '{}',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index on public.leads (owner_id);
create index on public.leads (stage_id);
create index on public.leads (status);
create index on public.leads (next_action_at);
create trigger leads_updated_at before update on public.leads
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- DEALS (Negócios — conversão Lead → Negócio, sync Bitrix)
-- ─────────────────────────────────────────────────────────────
create table public.deals (
  id            uuid primary key default gen_random_uuid(),
  lead_id       uuid not null references public.leads(id) on delete cascade,
  title         text,
  value         numeric(14,2) not null default 0,
  stage         text,
  status        text not null default 'aberto',
  owner_id      uuid references public.profiles(id) on delete set null,
  bitrix_deal_id text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on public.deals (lead_id);
create trigger deals_updated_at before update on public.deals
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- ACTIVITIES (timeline única por lead)
-- ─────────────────────────────────────────────────────────────
create table public.activities (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references public.leads(id) on delete cascade,
  user_id    uuid references public.profiles(id) on delete set null,
  type       activity_type not null,
  outcome    text,
  payload    jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.activities (lead_id, created_at desc);
create index on public.activities (user_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- CADENCES & STEPS & ENROLLMENTS
-- ─────────────────────────────────────────────────────────────
create table public.cadences (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  active      boolean not null default true,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.cadence_steps (
  id         uuid primary key default gen_random_uuid(),
  cadence_id uuid not null references public.cadences(id) on delete cascade,
  day_offset int not null default 0,
  channel    cadence_channel not null,
  template   text,
  position   int not null,
  created_at timestamptz not null default now()
);
create index on public.cadence_steps (cadence_id, position);

create table public.cadence_enrollments (
  id           uuid primary key default gen_random_uuid(),
  lead_id      uuid not null references public.leads(id) on delete cascade,
  cadence_id   uuid not null references public.cadences(id) on delete cascade,
  current_step int not null default 0,
  status       enrollment_status not null default 'ativa',
  next_due_at  timestamptz,
  enrolled_by  uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (lead_id, cadence_id)
);
create index on public.cadence_enrollments (status, next_due_at);

-- ─────────────────────────────────────────────────────────────
-- TASKS (geradas por cadência ou manuais — fila "Hoje" do SDR)
-- ─────────────────────────────────────────────────────────────
create table public.tasks (
  id              uuid primary key default gen_random_uuid(),
  lead_id         uuid not null references public.leads(id) on delete cascade,
  assignee_id     uuid references public.profiles(id) on delete set null,
  channel         task_channel not null default 'task',
  title           text not null,
  notes           text,
  due_at          timestamptz,
  status          task_status not null default 'pendente',
  cadence_step_id uuid references public.cadence_steps(id) on delete set null,
  completed_at    timestamptz,
  created_at      timestamptz not null default now()
);
create index on public.tasks (assignee_id, status, due_at);
create index on public.tasks (lead_id);

-- ─────────────────────────────────────────────────────────────
-- CALLS (Telefonia — Telnyx, provider-agnostic)
-- ─────────────────────────────────────────────────────────────
create table public.calls (
  id               uuid primary key default gen_random_uuid(),
  lead_id          uuid references public.leads(id) on delete cascade,
  user_id          uuid references public.profiles(id) on delete set null,
  provider         text not null default 'telnyx',
  provider_call_id text,
  direction        call_direction not null default 'outbound',
  duration_seconds int not null default 0,
  recording_url    text,
  disposition      call_disposition,
  notes            text,
  started_at       timestamptz,
  created_at       timestamptz not null default now()
);
create index on public.calls (lead_id, created_at desc);
create index on public.calls (user_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- WHATSAPP (ChatApp — linhas/sessões e mensagens)
-- ─────────────────────────────────────────────────────────────
create table public.wa_sessions (
  id          uuid primary key default gen_random_uuid(),
  provider    text not null default 'chatapp',
  external_id text,
  phone       text,
  status      text not null default 'disconnected',
  created_at  timestamptz not null default now()
);

create table public.wa_messages (
  id                  uuid primary key default gen_random_uuid(),
  lead_id             uuid references public.leads(id) on delete set null,
  session_id          uuid references public.wa_sessions(id) on delete set null,
  direction           wa_direction not null,
  body                text,
  media_url           text,
  external_message_id text,
  status              text,
  created_at          timestamptz not null default now()
);
create index on public.wa_messages (lead_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- INTEGRATIONS (config NÃO-secreta + status; segredos vão em env)
-- ─────────────────────────────────────────────────────────────
create table public.integrations (
  id         uuid primary key default gen_random_uuid(),
  provider   text not null unique,   -- telnyx | chatapp | bitrix
  config     jsonb not null default '{}',
  active     boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger integrations_updated_at before update on public.integrations
  for each row execute function public.set_updated_at();
