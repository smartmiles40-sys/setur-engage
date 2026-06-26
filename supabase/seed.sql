-- Seed base (roda no `supabase db reset`). Não depende de usuários.
-- Pipeline padrão + estágios do Kanban. Usuários/leads vêm de `npm run seed`.

insert into public.pipelines (id, name, is_default)
values ('11111111-1111-1111-1111-111111111111', 'Comercial', true)
on conflict (id) do nothing;

insert into public.stages (pipeline_id, name, position, color, is_won, is_lost) values
  ('11111111-1111-1111-1111-111111111111', 'Novo',         0, '#64748b', false, false),
  ('11111111-1111-1111-1111-111111111111', 'Em contato',   1, '#3b82f6', false, false),
  ('11111111-1111-1111-1111-111111111111', 'Qualificado',  2, '#8b5cf6', false, false),
  ('11111111-1111-1111-1111-111111111111', 'Reunião',      3, '#f59e0b', false, false),
  ('11111111-1111-1111-1111-111111111111', 'Ganho',        4, '#22c55e', true,  false),
  ('11111111-1111-1111-1111-111111111111', 'Perdido',      5, '#ef4444', false, true)
on conflict do nothing;
