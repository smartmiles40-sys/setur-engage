-- Setur Engage — Agendador de Cadências (Épico 4)
-- ─────────────────────────────────────────────────────────────
-- O QUE FAZ
--   process_due_cadences(): para cada inscrição 'ativa' cujo next_due_at
--   já venceu, materializa a tarefa do passo atual (assignee = dono do lead),
--   grava uma activity, e avança a inscrição para o próximo passo — ou a
--   conclui se não houver mais passos.
--
-- ─────────────────────────────────────────────────────────────
-- COMO AGENDAR (rodar de tempos em tempos)
--
-- OPÇÃO A — pg_cron no Supabase (recomendado; roda dentro do banco):
--   1. Habilite a extensão (Dashboard → Database → Extensions → "pg_cron")
--      ou via SQL:   create extension if not exists pg_cron;
--   2. Agende a cada 15 minutos:
--
--      select cron.schedule(
--        'process-due-cadences',           -- nome do job
--        '*/15 * * * *',                   -- cron: a cada 15 min
--        $$ select public.process_due_cadences(); $$
--      );
--
--   Para remover:  select cron.unschedule('process-due-cadences');
--   Para inspecionar:  select * from cron.job;  /  select * from cron.job_run_details order by start_time desc;
--
-- OPÇÃO B — Vercel Cron (se preferir orquestrar fora do banco):
--   Crie uma route (ex.: app/api/cron/cadences/route.ts) protegida por
--   CRON_SECRET que chame o RPC via service-role:
--      await supabaseAdmin.rpc('process_due_cadences')
--   e registre em vercel.json:
--      { "crons": [{ "path": "/api/cron/cadences", "schedule": "*/15 * * * *" }] }
--   (A route NÃO faz parte desta migration — só a função abaixo.)
-- ─────────────────────────────────────────────────────────────

create or replace function public.process_due_cadences()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  enr          record;
  step         record;
  next_step    record;
  task_title   text;
  created_count int := 0;
begin
  -- Trava as inscrições vencidas para evitar processamento duplicado em
  -- execuções concorrentes (skip locked = outra execução pula o que já está em uso).
  for enr in
    select e.*
    from public.cadence_enrollments e
    where e.status = 'ativa'
      and e.next_due_at is not null
      and e.next_due_at <= now()
    order by e.next_due_at asc
    for update skip locked
  loop
    -- Passo atual (por posição) da cadência da inscrição.
    select s.*
      into step
      from public.cadence_steps s
     where s.cadence_id = enr.cadence_id
       and s.position = enr.current_step
     limit 1;

    -- Sem passo nesta posição (cadência alterada / vazia) → conclui a inscrição.
    if step is null then
      update public.cadence_enrollments
         set status = 'concluida',
             next_due_at = null
       where id = enr.id;
      continue;
    end if;

    -- Título amigável da tarefa, a partir do canal e do template.
    task_title := coalesce(
      nullif(trim(step.template), ''),
      case step.channel
        when 'call'     then 'Ligar para o lead'
        when 'whatsapp' then 'Enviar WhatsApp ao lead'
        else 'Tarefa de cadência'
      end
    );

    -- Cria a tarefa do passo, atribuída ao dono do lead.
    insert into public.tasks (
      lead_id, assignee_id, channel, title, notes,
      due_at, status, cadence_step_id
    )
    select
      l.id,
      l.owner_id,
      step.channel::text::task_channel,   -- cadence_channel ⊂ task_channel (via text)
      task_title,
      step.template,
      enr.next_due_at,
      'pendente',
      step.id
    from public.leads l
    where l.id = enr.lead_id;

    -- Registra a materialização na timeline do lead.
    insert into public.activities (lead_id, user_id, type, outcome, payload)
    values (
      enr.lead_id,
      null,
      'task',
      'Tarefa de cadência gerada',
      jsonb_build_object(
        'cadence_id', enr.cadence_id,
        'cadence_step_id', step.id,
        'channel', step.channel,
        'step_position', step.position
      )
    );

    created_count := created_count + 1;

    -- Procura o próximo passo (próxima posição maior).
    select s.*
      into next_step
      from public.cadence_steps s
     where s.cadence_id = enr.cadence_id
       and s.position > enr.current_step
     order by s.position asc
     limit 1;

    if next_step is null then
      -- Era o último passo → inscrição concluída.
      update public.cadence_enrollments
         set status = 'concluida',
             current_step = enr.current_step,
             next_due_at = null
       where id = enr.id;
    else
      -- Avança: próximo passo e próximo vencimento, relativo ao vencimento atual.
      -- Intervalo = diferença de day_offset entre os passos (mínimo 0 dias).
      update public.cadence_enrollments
         set current_step = next_step.position,
             next_due_at = enr.next_due_at
               + (greatest(next_step.day_offset - step.day_offset, 0) || ' days')::interval
       where id = enr.id;
    end if;
  end loop;

  return created_count;
end;
$$;

comment on function public.process_due_cadences() is
  'Materializa tarefas das cadências vencidas e avança as inscrições. Agendar via pg_cron (*/15 * * * *) ou Vercel Cron — ver topo da migration.';

-- Permite que o role autenticado dispare manualmente, se necessário.
-- (Em produção quem chama é o pg_cron / service-role; a função é security definer.)
grant execute on function public.process_due_cadences() to authenticated, service_role;
