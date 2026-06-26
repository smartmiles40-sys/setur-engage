-- Setur Engage — Row Level Security
-- Regra: SDR enxerga/trabalha o que é dele; Gestor enxerga tudo.

-- ─────────────────────────────────────────────────────────────
-- HELPERS (security definer = ignoram RLS, evitam recursão)
-- ─────────────────────────────────────────────────────────────
create or replace function public.is_gestor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'gestor'
  );
$$;

create or replace function public.can_access_lead(p_lead uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_gestor() or exists (
    select 1 from public.leads l
    where l.id = p_lead and l.owner_id = auth.uid()
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- ENABLE RLS
-- ─────────────────────────────────────────────────────────────
alter table public.profiles            enable row level security;
alter table public.pipelines           enable row level security;
alter table public.stages              enable row level security;
alter table public.leads               enable row level security;
alter table public.deals               enable row level security;
alter table public.activities          enable row level security;
alter table public.cadences            enable row level security;
alter table public.cadence_steps       enable row level security;
alter table public.cadence_enrollments enable row level security;
alter table public.tasks               enable row level security;
alter table public.calls               enable row level security;
alter table public.wa_sessions         enable row level security;
alter table public.wa_messages         enable row level security;
alter table public.integrations        enable row level security;

-- ─────────────────────────────────────────────────────────────
-- PROFILES — todos autenticados leem (nomes); edita o próprio ou gestor
-- ─────────────────────────────────────────────────────────────
create policy profiles_select on public.profiles
  for select to authenticated using (true);
create policy profiles_update on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_gestor());
create policy profiles_insert on public.profiles
  for insert to authenticated with check (public.is_gestor());

-- ─────────────────────────────────────────────────────────────
-- CONFIG COMPARTILHADA (pipelines, stages, cadences, steps) —
-- todos leem; só gestor escreve
-- ─────────────────────────────────────────────────────────────
create policy pipelines_select on public.pipelines for select to authenticated using (true);
create policy pipelines_write  on public.pipelines for all    to authenticated using (public.is_gestor()) with check (public.is_gestor());

create policy stages_select on public.stages for select to authenticated using (true);
create policy stages_write  on public.stages for all    to authenticated using (public.is_gestor()) with check (public.is_gestor());

create policy cadences_select on public.cadences for select to authenticated using (true);
create policy cadences_write  on public.cadences for all    to authenticated using (public.is_gestor()) with check (public.is_gestor());

create policy cadence_steps_select on public.cadence_steps for select to authenticated using (true);
create policy cadence_steps_write  on public.cadence_steps for all    to authenticated using (public.is_gestor()) with check (public.is_gestor());

create policy wa_sessions_select on public.wa_sessions for select to authenticated using (true);
create policy wa_sessions_write  on public.wa_sessions for all    to authenticated using (public.is_gestor()) with check (public.is_gestor());

-- ─────────────────────────────────────────────────────────────
-- LEADS — dono ou gestor
-- ─────────────────────────────────────────────────────────────
create policy leads_select on public.leads
  for select to authenticated using (owner_id = auth.uid() or public.is_gestor());
create policy leads_insert on public.leads
  for insert to authenticated with check (owner_id = auth.uid() or public.is_gestor());
create policy leads_update on public.leads
  for update to authenticated using (owner_id = auth.uid() or public.is_gestor());
create policy leads_delete on public.leads
  for delete to authenticated using (owner_id = auth.uid() or public.is_gestor());

-- ─────────────────────────────────────────────────────────────
-- FILHOS DO LEAD (deals, activities, enrollments, calls, wa_messages)
-- visíveis se o lead é acessível
-- ─────────────────────────────────────────────────────────────
create policy deals_all on public.deals
  for all to authenticated
  using (public.can_access_lead(lead_id)) with check (public.can_access_lead(lead_id));

create policy activities_all on public.activities
  for all to authenticated
  using (public.can_access_lead(lead_id)) with check (public.can_access_lead(lead_id));

create policy enrollments_all on public.cadence_enrollments
  for all to authenticated
  using (public.can_access_lead(lead_id)) with check (public.can_access_lead(lead_id));

create policy calls_all on public.calls
  for all to authenticated
  using (lead_id is null or public.can_access_lead(lead_id))
  with check (lead_id is null or public.can_access_lead(lead_id));

create policy wa_messages_all on public.wa_messages
  for all to authenticated
  using (lead_id is null or public.can_access_lead(lead_id))
  with check (lead_id is null or public.can_access_lead(lead_id));

-- ─────────────────────────────────────────────────────────────
-- TASKS — atribuída ao SDR ou lead acessível
-- ─────────────────────────────────────────────────────────────
create policy tasks_all on public.tasks
  for all to authenticated
  using (assignee_id = auth.uid() or public.can_access_lead(lead_id))
  with check (assignee_id = auth.uid() or public.can_access_lead(lead_id));

-- ─────────────────────────────────────────────────────────────
-- INTEGRATIONS — só gestor
-- ─────────────────────────────────────────────────────────────
create policy integrations_all on public.integrations
  for all to authenticated using (public.is_gestor()) with check (public.is_gestor());

-- ─────────────────────────────────────────────────────────────
-- REALTIME — Kanban e timeline ao vivo
-- ─────────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.leads;
alter publication supabase_realtime add table public.activities;
alter publication supabase_realtime add table public.tasks;
alter publication supabase_realtime add table public.calls;
alter publication supabase_realtime add table public.wa_messages;
