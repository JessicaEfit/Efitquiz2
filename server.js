require("dotenv").config();

const express = require("express");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = process.env.PORT || 3000;

// ===============================
// CONFIG
// ===============================
const SUPABASE_URL = process.env.SUPABASE_URL || "https://tzhaeriqeczeypnihuko.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "sb_secret_H7aWRkDtSNMt6PS3oP6wEg_jOMt15pX";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// ===============================
// MIDDLEWARES
// ===============================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// ===============================
// PÁGINAS
// ===============================
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/dashboard", (req, res) => {
  res.sendFile(path.join(__dirname, "dashboard.html"));
});

// ===============================
// HELPERS
// ===============================
function num(v) {
  const n = Number(v || 0);
  return Number.isFinite(n) ? n : 0;
}

function uniqueCount(values) {
  return new Set((values || []).filter(Boolean)).size;
}

function getFirstStepForObjective(objetivo) {
  if (objetivo === "Emagrecimento") return "altura_cm";
  if (objetivo === "Fortalecimento") return "rotina";
  if (objetivo === "Condicionamento") return "rotina";
  if (objetivo === "Dores/Postura") return "dor_intensidade";
  if (objetivo === "Retomada") return "tempo_parado";
  return null;
}

async function fetchQuizEvents() {
  const { data, error } = await supabase
    .from("quiz_events")
    .select(`
      session_id,
      event_name,
      step_id,
      step_index,
      answer_value,
      unidade,
      objetivo,
      interesse,
      utm_campaign,
      created_at
    `)
    .eq("quiz_name", "Quiz E-FIT")
    .order("created_at", { ascending: true });

  if (error) {
    throw error;
  }

  return Array.isArray(data) ? data : [];
}

function buildSessionMap(events) {
  const sessions = new Map();

  for (const ev of events) {
    const sid = ev.session_id;
    if (!sid) continue;

    if (!sessions.has(sid)) {
      sessions.set(sid, {
        session_id: sid,
        events: [],
        started: false,
        completed: false,
        lead: false,
        objetivo: null,
        unidade: null,
        utm_campaign: null,
        interesse: null
      });
    }

    const s = sessions.get(sid);
    s.events.push(ev);

    if (ev.event_name === "QuizStart") s.started = true;
    if (ev.event_name === "QuizComplete") s.completed = true;
    if (ev.event_name === "Lead" || ev.event_name === "WhatsAppCTA") s.lead = true;

    if (!s.objetivo && ev.objetivo) s.objetivo = ev.objetivo;
    if (!s.unidade && ev.unidade) s.unidade = ev.unidade;
    if (!s.utm_campaign && ev.utm_campaign) s.utm_campaign = ev.utm_campaign;
    if (!s.interesse && ev.interesse) s.interesse = ev.interesse;

    if (!s.objetivo && ev.step_id === "objetivo" && ev.answer_value) {
      s.objetivo = ev.answer_value;
    }

    if (!s.unidade && ev.step_id === "unidade" && ev.answer_value) {
      s.unidade = ev.answer_value;
    }

    if (!s.interesse && ev.step_id === "interesse" && ev.answer_value) {
      s.interesse = ev.answer_value;
    }
  }

  return sessions;
}

function getAllRelevantSteps() {
  return [
    "intro",
    "objetivo",
    "altura_cm",
    "peso_kg",
    "idade",
    "rotina",
    "dificuldade",
    "dor_intensidade",
    "tempo_parado",
    "carrossel_metodo",
    "unidade",
    "horario",
    "resultado_avaliacao",
    "interesse",
    "nome",
    "whatsapp",
    "email",
    "resultado_final"
  ];
}

function getExpectedStepsForSession(session) {
  const objetivo = session.objetivo;
  const base = ["intro", "objetivo"];

  if (objetivo === "Emagrecimento") {
    return [
      ...base,
      "altura_cm",
      "peso_kg",
      "idade",
      "carrossel_metodo",
      "unidade",
      "horario",
      "resultado_avaliacao",
      "interesse",
      "nome",
      "whatsapp",
      "email",
      "resultado_final"
    ];
  }

  if (objetivo === "Fortalecimento") {
    return [
      ...base,
      "rotina",
      "dificuldade",
      "carrossel_metodo",
      "unidade",
      "horario",
      "resultado_avaliacao",
      "interesse",
      "nome",
      "whatsapp",
      "email",
      "resultado_final"
    ];
  }

  if (objetivo === "Condicionamento") {
    return [
      ...base,
      "rotina",
      "dificuldade",
      "carrossel_metodo",
      "unidade",
      "horario",
      "resultado_avaliacao",
      "interesse",
      "nome",
      "whatsapp",
      "email",
      "resultado_final"
    ];
  }

  if (objetivo === "Dores/Postura") {
    return [
      ...base,
      "dor_intensidade",
      "rotina",
      "carrossel_metodo",
      "unidade",
      "horario",
      "resultado_avaliacao",
      "interesse",
      "nome",
      "whatsapp",
      "email",
      "resultado_final"
    ];
  }

  if (objetivo === "Retomada") {
    return [
      ...base,
      "tempo_parado",
      "dificuldade",
      "carrossel_metodo",
      "unidade",
      "horario",
      "resultado_avaliacao",
      "interesse",
      "nome",
      "whatsapp",
      "email",
      "resultado_final"
    ];
  }

  return base;
}

function buildSummary(events, sessionsMap) {
  const sessions = Array.from(sessionsMap.values());

  const startedSessions = sessions.filter((s) => s.started);
  const completedSessions = sessions.filter((s) => s.completed);
  const leadSessions = sessions.filter((s) => s.lead);

  const totalSessions = startedSessions.length;
  const completed = completedSessions.length;
  const leads = leadSessions.length;

  return {
    sessions_started: totalSessions,
    quiz_completed: completed,
    leads,
    completion_rate: totalSessions ? (completed / totalSessions) * 100 : 0,
    lead_rate: totalSessions ? (leads / totalSessions) * 100 : 0,
    total_events: events.length
  };
}

function buildStepsData(events, sessionsMap) {
  const steps = getAllRelevantSteps();

  const stepViewsMap = new Map();
  const stepAnswersMap = new Map();

  for (const step of steps) {
    stepViewsMap.set(step, new Set());
    stepAnswersMap.set(step, new Set());
  }

  for (const ev of events) {
    if (!ev.step_id) continue;

    if (!stepViewsMap.has(ev.step_id)) {
      stepViewsMap.set(ev.step_id, new Set());
    }
    if (!stepAnswersMap.has(ev.step_id)) {
      stepAnswersMap.set(ev.step_id, new Set());
    }

    if (ev.event_name === "QuizStepView") {
      stepViewsMap.get(ev.step_id).add(ev.session_id);
    }

    if (
      ev.event_name === "QuizAnswer" ||
      ev.event_name === "QuizComplete" ||
      ev.event_name === "Lead" ||
      ev.event_name === "WhatsAppCTA"
    ) {
      stepAnswersMap.get(ev.step_id).add(ev.session_id);
    }
  }

  const stepRows = [];

  for (const step of steps) {
    const views = stepViewsMap.get(step)?.size || 0;
    const answers = stepAnswersMap.get(step)?.size || 0;

    let expectedSessions = 0;

    for (const session of sessionsMap.values()) {
      const expectedSteps = getExpectedStepsForSession(session);
      if (expectedSteps.includes(step)) {
        expectedSessions += 1;
      }
    }

    const baseline = Math.max(views, expectedSessions);
    const dropoffs = Math.max(baseline - answers, 0);
    const dropoffRate = baseline > 0 ? (dropoffs / baseline) * 100 : 0;

    stepRows.push({
      step_id: step,
      step_views: views,
      step_answers: answers,
      drop_offs: dropoffs,
      dropoff_rate: dropoffRate
    });
  }

  return stepRows.filter((row) => row.step_views > 0 || row.step_answers > 0);
}

function buildGoalsData(sessionsMap) {
  const grouped = new Map();

  for (const s of sessionsMap.values()) {
    if (!s.started) continue;

    const key = s.objetivo || "Não identificado";

    if (!grouped.has(key)) {
      grouped.set(key, {
        objetivo: key,
        sessions_started: 0,
        quiz_completed: 0,
        leads: 0
      });
    }

    const row = grouped.get(key);
    row.sessions_started += 1;
    if (s.completed) row.quiz_completed += 1;
    if (s.lead) row.leads += 1;
  }

  return Array.from(grouped.values()).sort((a, b) => b.leads - a.leads);
}

function buildCampaignsData(sessionsMap) {
  const grouped = new Map();

  for (const s of sessionsMap.values()) {
    if (!s.started) continue;

    const key = s.utm_campaign || "Sem campanha";

    if (!grouped.has(key)) {
      grouped.set(key, {
        utm_campaign: key,
        sessions_started: 0,
        quiz_completed: 0,
        leads: 0
      });
    }

    const row = grouped.get(key);
    row.sessions_started += 1;
    if (s.completed) row.quiz_completed += 1;
    if (s.lead) row.leads += 1;
  }

  return Array.from(grouped.values()).sort((a, b) => b.leads - a.leads);
}

function buildUnitsData(sessionsMap) {
  const grouped = new Map();

  for (const s of sessionsMap.values()) {
    if (!s.started) continue;

    const key = s.unidade || "Sem unidade";

    if (!grouped.has(key)) {
      grouped.set(key, {
        unidade: key,
        sessions_started: 0,
        quiz_completed: 0,
        leads: 0
      });
    }

    const row = grouped.get(key);
    row.sessions_started += 1;
    if (s.completed) row.quiz_completed += 1;
    if (s.lead) row.leads += 1;
  }

  return Array.from(grouped.values()).sort((a, b) => b.leads - a.leads);
}


// ===============================
// API TRACKING (FRONT -> BACK -> SUPABASE)
// ===============================
app.post("/api/quiz-event", async (req, res) => {
  try {
    const payload = req.body || {};

    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ ok: false, error: "Payload inválido" });
    }

    const session_id = String(payload.session_id || "").trim();
    const quiz_name = String(payload.quiz_name || "Quiz E-FIT").trim();
    const event_name = String(payload.event_name || "").trim();

    if (!session_id) {
      return res.status(400).json({ ok: false, error: "session_id é obrigatório" });
    }

    if (!event_name) {
      return res.status(400).json({ ok: false, error: "event_name é obrigatório" });
    }

    const row = {
      session_id,
      quiz_name,
      event_name,
      event_source: payload.event_source || "web",

      step_id: payload.step_id || null,
      step_index: payload.step_index ?? null,
      answer_value: payload.answer_value ?? null,

      unidade: payload.unidade || null,
      objetivo: payload.objetivo || null,
      interesse: payload.interesse || null,

      nome: payload.nome || null,
      whatsapp: payload.whatsapp || null,
      email: payload.email || null,

      utm_source: payload.utm_source || null,
      utm_medium: payload.utm_medium || null,
      utm_campaign: payload.utm_campaign || null,
      utm_content: payload.utm_content || null,
      utm_term: payload.utm_term || null,

      page_url: payload.page_url || null,
      user_agent: payload.user_agent || req.headers["user-agent"] || null
    };

    const { data, error } = await supabase
      .from("quiz_events")
      .insert([row])
      .select("id")
      .single();

    if (error) {
      console.error("Erro ao inserir /api/quiz-event:", error);
      return res.status(500).json({
        ok: false,
        error: "Erro ao salvar evento",
        details: error.message || null
      });
    }

    return res.json({
      ok: true,
      id: data?.id || null
    });
  } catch (error) {
    console.error("Erro inesperado /api/quiz-event:", error);
    return res.status(500).json({
      ok: false,
      error: "Erro interno ao salvar evento"
    });
  }
});

// ===============================
// API DASHBOARD
// ===============================
app.get("/api/dashboard/summary", async (req, res) => {
  try {
    const events = await fetchQuizEvents();
    const sessionsMap = buildSessionMap(events);
    const summary = buildSummary(events, sessionsMap);
    res.json([summary]);
  } catch (error) {
    console.error("Erro /api/dashboard/summary:", error);
    res.status(500).json({ error: "Erro ao carregar summary" });
  }
});

app.get("/api/dashboard/steps", async (req, res) => {
  try {
    const events = await fetchQuizEvents();
    const sessionsMap = buildSessionMap(events);
    const steps = buildStepsData(events, sessionsMap);
    res.json(steps);
  } catch (error) {
    console.error("Erro /api/dashboard/steps:", error);
    res.status(500).json({ error: "Erro ao carregar steps" });
  }
});

app.get("/api/dashboard/goals", async (req, res) => {
  try {
    const events = await fetchQuizEvents();
    const sessionsMap = buildSessionMap(events);
    const goals = buildGoalsData(sessionsMap);
    res.json(goals);
  } catch (error) {
    console.error("Erro /api/dashboard/goals:", error);
    res.status(500).json({ error: "Erro ao carregar goals" });
  }
});

app.get("/api/dashboard/campaigns", async (req, res) => {
  try {
    const events = await fetchQuizEvents();
    const sessionsMap = buildSessionMap(events);
    const campaigns = buildCampaignsData(sessionsMap);
    res.json(campaigns);
  } catch (error) {
    console.error("Erro /api/dashboard/campaigns:", error);
    res.status(500).json({ error: "Erro ao carregar campaigns" });
  }
});

app.get("/api/dashboard/units", async (req, res) => {
  try {
    const events = await fetchQuizEvents();
    const sessionsMap = buildSessionMap(events);
    const units = buildUnitsData(sessionsMap);
    res.json(units);
  } catch (error) {
    console.error("Erro /api/dashboard/units:", error);
    res.status(500).json({ error: "Erro ao carregar units" });
  }
});



// ===============================
// HEALTHCHECK
// ===============================
app.get("/health", (req, res) => {
  res.json({
    ok: true,
    app: "Quiz E-FIT",
    timestamp: new Date().toISOString()
  });
});

// ===============================
// START
// ===============================
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
