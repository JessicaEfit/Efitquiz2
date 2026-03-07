// ===============================
// HELPERS
// ===============================
function fmtNumber(value) {
  const n = Number(value || 0);
  return Number.isFinite(n) ? n.toLocaleString("pt-BR") : "0";
}

function fmtPercent(value) {
  const n = Number(value || 0);
  return `${n.toFixed(1).replace(".", ",")}%`;
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function badgeClassByRate(rate) {
  const n = Number(rate || 0);
  if (n >= 35) return "badge badge-good";
  if (n >= 15) return "badge badge-mid";
  return "badge badge-bad";
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setLoading(isLoading) {
  document.body.classList.toggle("loading", isLoading);
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Erro ao buscar ${url}: ${res.status}`);
  }
  return res.json();
}

// ===============================
// ELEMENTOS
// ===============================
const els = {
  refreshBtn: document.getElementById("refreshBtn"),

  kpiSessions: document.getElementById("kpiSessions"),
  kpiCompleted: document.getElementById("kpiCompleted"),
  kpiLeads: document.getElementById("kpiLeads"),
  kpiCompletionRate: document.getElementById("kpiCompletionRate"),
  kpiLeadRate: document.getElementById("kpiLeadRate"),

  stepsTableBody: document.getElementById("stepsTableBody"),
  insightsList: document.getElementById("insightsList"),
  goalsTableBody: document.getElementById("goalsTableBody"),
  campaignsTableBody: document.getElementById("campaignsTableBody"),
  unitsTableBody: document.getElementById("unitsTableBody")
};

// ===============================
// RENDER KPIs
// ===============================
function renderSummary(summary) {
  const row = Array.isArray(summary) ? summary[0] : summary || {};

  const sessions =
    Number(row.sessions_started ?? row.total_sessions ?? row.sessions ?? row.started ?? 0);

  const completed =
    Number(row.quiz_completed ?? row.completed_sessions ?? row.completed ?? 0);

  const leads =
    Number(row.leads ?? row.total_leads ?? row.whatsapp_cta ?? 0);

  const completionRate =
    sessions > 0 ? (completed / sessions) * 100 : Number(row.completion_rate ?? 0);

  const leadRate =
    sessions > 0 ? (leads / sessions) * 100 : Number(row.lead_rate ?? 0);

  els.kpiSessions.textContent = fmtNumber(sessions);
  els.kpiCompleted.textContent = fmtNumber(completed);
  els.kpiLeads.textContent = fmtNumber(leads);
  els.kpiCompletionRate.textContent = fmtPercent(completionRate);
  els.kpiLeadRate.textContent = fmtPercent(leadRate);

  return { sessions, completed, leads, completionRate, leadRate };
}

// ===============================
// RENDER ETAPAS
// ===============================
function normalizeStepRow(row) {
  const stepName =
    row.step_id ??
    row.step_name ??
    row.etapa ??
    row.label ??
    "sem_etapa";

  const views =
    Number(row.step_views ?? row.views ?? row.visualizacoes ?? row.sessions ?? 0);

  const advances =
    Number(row.step_answers ?? row.answers ?? row.advances ?? row.respostas ?? 0);

  const dropoffs =
    Number(
      row.drop_offs ??
      row.dropoffs ??
      row.abandonos ??
      Math.max(views - advances, 0)
    );

  const dropoffRate =
    views > 0
      ? (dropoffs / views) * 100
      : Number(row.dropoff_rate ?? row.abandono_taxa ?? 0);

  return {
    stepName,
    views,
    advances,
    dropoffs,
    dropoffRate
  };
}

function renderSteps(rows) {
  const data = safeArray(rows).map(normalizeStepRow);

  if (!data.length) {
    els.stepsTableBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">Nenhum dado de etapa encontrado.</td>
      </tr>
    `;
    return [];
  }

  els.stepsTableBody.innerHTML = data
    .map((row) => {
      return `
        <tr>
          <td><strong>${escapeHtml(row.stepName)}</strong></td>
          <td>${fmtNumber(row.views)}</td>
          <td>${fmtNumber(row.advances)}</td>
          <td>${fmtNumber(row.dropoffs)}</td>
          <td><span class="${badgeClassByRate(row.dropoffRate)}">${fmtPercent(row.dropoffRate)}</span></td>
        </tr>
      `;
    })
    .join("");

  return data;
}

// ===============================
// RENDER TABELAS GERAIS
// ===============================
function normalizePerfRow(row, type) {
  const name =
    row.name ??
    row.goal ??
    row.objetivo ??
    row.utm_campaign ??
    row.campaign ??
    row.unidade ??
    row.unit ??
    row.label ??
    (type === "goal" ? "Não identificado" : type === "campaign" ? "Sem campanha" : "Sem unidade");

  const sessions =
    Number(row.sessions_started ?? row.sessions ?? row.started ?? row.total_sessions ?? 0);

  const completed =
    Number(row.quiz_completed ?? row.completed ?? row.total_completed ?? 0);

  const leads =
    Number(row.leads ?? row.total_leads ?? row.whatsapp_cta ?? 0);

  const leadRate =
    sessions > 0 ? (leads / sessions) * 100 : Number(row.lead_rate ?? 0);

  return {
    name,
    sessions,
    completed,
    leads,
    leadRate
  };
}

function renderGenericTable(tbody, rows, type) {
  const data = safeArray(rows).map((row) => normalizePerfRow(row, type));

  if (!data.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">Nenhum dado encontrado.</td>
      </tr>
    `;
    return [];
  }

  tbody.innerHTML = data
    .map((row) => {
      return `
        <tr>
          <td><strong>${escapeHtml(row.name)}</strong></td>
          <td>${fmtNumber(row.sessions)}</td>
          <td>${fmtNumber(row.completed)}</td>
          <td>${fmtNumber(row.leads)}</td>
          <td><span class="${badgeClassByRate(row.leadRate)}">${fmtPercent(row.leadRate)}</span></td>
        </tr>
      `;
    })
    .join("");

  return data;
}

// ===============================
// INSIGHTS
// ===============================
function buildInsights({ summaryStats, stepsData, goalsData, campaignsData, unitsData }) {
  const insights = [];

  if (summaryStats.sessions > 0) {
    insights.push({
      title: "Leitura geral do funil",
      text: `O quiz iniciou ${fmtNumber(summaryStats.sessions)} sessões, converteu ${fmtNumber(summaryStats.completed)} em conclusão e gerou ${fmtNumber(summaryStats.leads)} leads, com taxa de lead de ${fmtPercent(summaryStats.leadRate)}.`
    });
  }

  if (stepsData.length) {
    const worstStep = [...stepsData].sort((a, b) => b.dropoffRate - a.dropoffRate)[0];
    const bestStep = [...stepsData].sort((a, b) => a.dropoffRate - b.dropoffRate)[0];

    if (worstStep) {
      insights.push({
        title: "Maior ponto de vazamento",
        text: `A etapa com maior abandono foi "${worstStep.stepName}", com ${fmtPercent(worstStep.dropoffRate)} de perda. Esse é o primeiro lugar para revisar copy, ordem ou fricção.`
      });
    }

    if (bestStep) {
      insights.push({
        title: "Etapa mais saudável",
        text: `A etapa "${bestStep.stepName}" teve o menor abandono proporcional, em ${fmtPercent(bestStep.dropoffRate)}. Isso sugere boa aderência dessa parte do fluxo.`
      });
    }
  }

  if (goalsData.length) {
    const bestGoal = [...goalsData].sort((a, b) => b.leadRate - a.leadRate)[0];
    if (bestGoal) {
      insights.push({
        title: "Objetivo que mais gera lead",
        text: `O objetivo "${bestGoal.name}" está com a melhor taxa de lead, em ${fmtPercent(bestGoal.leadRate)}. Vale observar se o criativo e a promessa estão puxando esse perfil com mais força.`
      });
    }
  }

  if (campaignsData.length) {
    const bestCampaign = [...campaignsData].sort((a, b) => b.leadRate - a.leadRate)[0];
    if (bestCampaign) {
      insights.push({
        title: "Campanha mais eficiente",
        text: `A campanha "${bestCampaign.name}" aparece com a melhor taxa de lead, em ${fmtPercent(bestCampaign.leadRate)}. Ela merece virar referência para os próximos testes.`
      });
    }
  }

  if (unitsData.length) {
    const bestUnit = [...unitsData].sort((a, b) => b.leads - a.leads)[0];
    if (bestUnit) {
      insights.push({
        title: "Unidade com mais tração",
        text: `A unidade "${bestUnit.name}" concentra o maior volume de leads até agora, com ${fmtNumber(bestUnit.leads)} conversões registradas.`
      });
    }
  }

  return insights.slice(0, 5);
}

function renderInsights(insights) {
  if (!insights.length) {
    els.insightsList.innerHTML = `
      <div class="insight-item">
        <strong>Sem insights suficientes</strong>
        <span>Ainda não há dados suficientes para gerar leituras úteis.</span>
      </div>
    `;
    return;
  }

  els.insightsList.innerHTML = insights
    .map(
      (item) => `
        <div class="insight-item">
          <strong>${escapeHtml(item.title)}</strong>
          <span>${escapeHtml(item.text)}</span>
        </div>
      `
    )
    .join("");
}

// ===============================
// CARGA PRINCIPAL
// ===============================
async function loadDashboard() {
  setLoading(true);

  try {
    const [summary, steps, goals, campaigns, units] = await Promise.all([
      fetchJson("/api/dashboard/summary"),
      fetchJson("/api/dashboard/steps"),
      fetchJson("/api/dashboard/goals"),
      fetchJson("/api/dashboard/campaigns"),
      fetchJson("/api/dashboard/units")
    ]);

    const summaryStats = renderSummary(summary);
    const stepsData = renderSteps(steps);
    const goalsData = renderGenericTable(els.goalsTableBody, goals, "goal");
    const campaignsData = renderGenericTable(els.campaignsTableBody, campaigns, "campaign");
    const unitsData = renderGenericTable(els.unitsTableBody, units, "unit");

    const insights = buildInsights({
      summaryStats,
      stepsData,
      goalsData,
      campaignsData,
      unitsData
    });

    renderInsights(insights);
  } catch (err) {
    console.error("Erro ao carregar dashboard:", err);

    els.stepsTableBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">Erro ao carregar etapas.</td>
      </tr>
    `;

    els.goalsTableBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">Erro ao carregar objetivos.</td>
      </tr>
    `;

    els.campaignsTableBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">Erro ao carregar campanhas.</td>
      </tr>
    `;

    els.unitsTableBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">Erro ao carregar unidades.</td>
      </tr>
    `;

    els.insightsList.innerHTML = `
      <div class="insight-item">
        <strong>Erro ao carregar dashboard</strong>
        <span>Verifique se as rotas da API e as views do Supabase já estão alinhadas com o novo funil.</span>
      </div>
    `;
  } finally {
    setLoading(false);
  }
}

// ===============================
// EVENTOS
// ===============================
els.refreshBtn?.addEventListener("click", loadDashboard);

document.addEventListener("DOMContentLoaded", () => {
  loadDashboard();
});
