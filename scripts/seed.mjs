/**
 * Seed de demonstração do Setur Engage.
 * Cria Gestor + 2 SDRs, leads distribuídos no Kanban, atividades, tarefas e uma cadência.
 *
 * Uso:  node --env-file=.env.local scripts/seed.mjs
 * (precisa de NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY)
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "Faltam NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY no .env.local",
  );
  process.exit(1);
}

const db = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PASSWORD = "engage123";
const USERS = [
  { email: "gestor@seturengage.com", full_name: "Bruno Oliveira", role: "gestor" },
  { email: "sdr1@seturengage.com", full_name: "Mariana Costa", role: "sdr" },
  { email: "sdr2@seturengage.com", full_name: "Rafael Santos", role: "sdr" },
];

const COMPANIES = [
  "Tech Solutions", "Vale Verde Agro", "Construtora Horizonte", "Clínica Vida",
  "Logística Sul", "Moda Urbana", "EduMais", "FinPlus", "AutopeçasBR",
  "Restaurante Sabor", "Imobiliária Premium", "Academia Forte", "PetCare",
  "Gráfica Express", "Consultoria Alfa", "Energia Solar MG", "Viagens Atlântico",
  "Seguros Confiança",
];
const FIRST = ["João", "Ana", "Pedro", "Carla", "Lucas", "Juliana", "Marcos", "Fernanda", "Bruno", "Patrícia", "Diego", "Camila"];
const LAST = ["Silva", "Souza", "Oliveira", "Lima", "Pereira", "Almeida", "Rodrigues", "Ferreira", "Gomes", "Martins"];
const SOURCES = ["Landing Page", "Indicação", "Google Ads", "Instagram", "Lista fria", "Evento"];

const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];
const phone = () =>
  `+5511${Math.floor(90000000 + Math.random() * 9999999)}`;
const daysFromNow = (d) => new Date(Date.now() + d * 86400000).toISOString();

async function getOrCreateUsers() {
  const ids = {};
  const { data: existing } = await db.auth.admin.listUsers({ perPage: 1000 });
  for (const u of USERS) {
    const found = existing?.users?.find((x) => x.email === u.email);
    let id = found?.id;
    if (!id) {
      const { data, error } = await db.auth.admin.createUser({
        email: u.email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: u.full_name, role: u.role },
      });
      if (error) throw error;
      id = data.user.id;
      console.log(`+ usuário ${u.email}`);
    } else {
      console.log(`= usuário ${u.email} (já existe)`);
    }
    ids[u.role === "gestor" ? "gestor" : u.email] = id;
    // garante role/nome corretos no profile
    await db.from("profiles").upsert({
      id,
      full_name: u.full_name,
      email: u.email,
      role: u.role,
      meta_mensal: u.role === "sdr" ? 200 : 0,
    });
  }
  return {
    gestor: ids["gestor"],
    sdrs: [ids["sdr1@seturengage.com"], ids["sdr2@seturengage.com"]],
  };
}

async function main() {
  const { sdrs } = await getOrCreateUsers();

  const { data: pipeline } = await db
    .from("pipelines")
    .select("id")
    .eq("is_default", true)
    .single();
  const { data: stages } = await db
    .from("stages")
    .select("id, position, is_won, is_lost")
    .eq("pipeline_id", pipeline.id)
    .order("position");

  // Estágios "em jogo" (exclui ganho/perdido para a maioria dos leads)
  const openStages = stages.filter((s) => !s.is_won && !s.is_lost);

  // ── Leads ──
  const leadsPayload = [];
  for (let i = 0; i < 36; i++) {
    const owner = sdrs[i % sdrs.length];
    const stage = Math.random() < 0.85 ? rnd(openStages) : rnd(stages);
    const status = stage.is_won ? "ganho" : stage.is_lost ? "perdido" : "ativo";
    leadsPayload.push({
      name: `${rnd(FIRST)} ${rnd(LAST)}`,
      company: rnd(COMPANIES),
      phone: phone(),
      email: `contato${i}@empresa.com.br`,
      source: rnd(SOURCES),
      owner_id: owner,
      pipeline_id: pipeline.id,
      stage_id: stage.id,
      status,
      next_action_at: status === "ativo" ? daysFromNow(Math.floor(Math.random() * 5) - 1) : null,
    });
  }
  const { data: leads, error: leadErr } = await db
    .from("leads")
    .insert(leadsPayload)
    .select("id, owner_id, name");
  if (leadErr) throw leadErr;
  console.log(`+ ${leads.length} leads`);

  // ── Atividades ──
  const acts = [];
  for (const lead of leads) {
    const n = Math.floor(Math.random() * 4);
    for (let k = 0; k < n; k++) {
      const type = rnd(["call", "whatsapp", "note"]);
      acts.push({
        lead_id: lead.id,
        user_id: lead.owner_id,
        type,
        outcome:
          type === "call"
            ? rnd(["atendeu", "nao_atendeu", "agendou", "sem_interesse"])
            : null,
        payload: { note: type === "note" ? "Follow-up registrado." : undefined },
        created_at: daysFromNow(-Math.floor(Math.random() * 10)),
      });
    }
  }
  if (acts.length) {
    await db.from("activities").insert(acts);
    console.log(`+ ${acts.length} atividades`);
  }

  // ── Tarefas (algumas vencendo hoje) ──
  const tasks = leads.slice(0, 18).map((lead, i) => ({
    lead_id: lead.id,
    assignee_id: lead.owner_id,
    channel: rnd(["call", "whatsapp", "task"]),
    title: rnd(["Ligar para retomar contato", "Enviar proposta", "Confirmar reunião", "Qualificar necessidade"]),
    due_at: daysFromNow(i < 9 ? 0 : Math.floor(Math.random() * 3)),
    status: "pendente",
  }));
  await db.from("tasks").insert(tasks);
  console.log(`+ ${tasks.length} tarefas`);

  // ── Cadência padrão ──
  const { data: cadence } = await db
    .from("cadences")
    .insert({ name: "Prospecção padrão", description: "Fluxo de 5 toques em 7 dias", active: true })
    .select("id")
    .single();
  await db.from("cadence_steps").insert([
    { cadence_id: cadence.id, day_offset: 0, channel: "call", template: "Primeira ligação de abertura", position: 0 },
    { cadence_id: cadence.id, day_offset: 1, channel: "whatsapp", template: "Olá {{nome}}, tudo bem? Sou da Setur...", position: 1 },
    { cadence_id: cadence.id, day_offset: 3, channel: "call", template: "Segunda tentativa de ligação", position: 2 },
    { cadence_id: cadence.id, day_offset: 5, channel: "whatsapp", template: "Reforço de proposta", position: 3 },
    { cadence_id: cadence.id, day_offset: 7, channel: "task", template: "Última tentativa / descarte", position: 4 },
  ]);
  console.log("+ cadência 'Prospecção padrão' (5 passos)");

  console.log("\n✅ Seed concluído.");
  console.log(`   Login Gestor: gestor@seturengage.com / ${PASSWORD}`);
  console.log(`   Login SDR:    sdr1@seturengage.com / ${PASSWORD}`);
}

main().catch((e) => {
  console.error("Erro no seed:", e.message ?? e);
  process.exit(1);
});
