import React from "react";
import { createRoot } from "react-dom/client";
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip);

const paletteColor = token => () =>
  getComputedStyle(document.documentElement).getPropertyValue(token).trim();
new MutationObserver(() => {
  for (const chart of Object.values(ChartJS.instances)) chart.update("none");
}).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});

const roots = new WeakMap();
function mount(element, component) {
  if (!roots.has(element)) roots.set(element, createRoot(element));
  roots.get(element).render(component);
}

const number = new Intl.NumberFormat("pt-BR");
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
function bytes(value) {
  for (const [unit, factor] of [
    ["GB", 1e9],
    ["MB", 1e6],
    ["kB", 1e3],
  ]) {
    if (value >= factor) return decimal.format(value / factor) + " " + unit;
  }
  return number.format(value) + " B";
}

function Metric({ label, value, detail, icon }) {
  return (
    <article className="metric-card">
      <div className="metric-heading">
        <span>{label}</span>
        <span className="metric-icon" aria-hidden="true" data-icon={icon} />
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

const palette = [
  "#ee7995",
  "#d6a3f6",
  "#79b8ff",
  "#6ad2c5",
  "#ffd087",
  "#ef987b",
  "#a3abee",
  "#e3a6cb",
  "#b7ce90",
  "#86a4ad",
];
const pink = "#ee7995";
const muted = "#738094";
const base = {
  locale: "pt-BR",
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "#272b36",
      titleColor: "#fff",
      bodyColor: "#eef1f6",
      borderColor: "#454b5a",
      borderWidth: 1,
      cornerRadius: 7,
      padding: 10,
    },
  },
};
const chartStyles = `
  .analytics-grid { display:grid; grid-template-columns:minmax(0, .9fr) minmax(0,1.1fr); gap:14px; align-items:stretch }
  .analytics-grid .chart-panel { margin:0 !important; }
  .chart-panel .visual-header { display:flex; justify-content:space-between; gap:12px; align-items:baseline; }
  .visual-subtitle { font-size:12px; color:var(--muted); }
  .ring-layout { display:flex; flex-wrap:wrap; align-items:center; gap:clamp(13px,2vw,28px); margin-top:20px; }
  .ring-frame { position:relative; width:clamp(98px,10vw,140px); aspect-ratio:1; flex:none; }
  .ring-frame canvas { width:100% !important; height:100% !important; }
  .ring-label { position:absolute; inset:0; display:grid; align-content:center; justify-items:center; pointer-events:none; }
  .ring-label strong { font-size:clamp(20px,2vw,30px); letter-spacing:-.055em; line-height:1.1; }
  .ring-label small { font-size:11px; }
  .chart-key { flex:1 1 140px; margin:0; padding:0; display:grid; list-style:none; gap:8px; }
  .chart-key li { display:grid; grid-template-columns:8px minmax(0,1fr) auto; align-items:baseline; gap:7px; font-size:12px; line-height:1.4; }
  .chart-key i { display:block; width:7px; height:7px; border-radius:2px; align-self:start; margin-top:.42em; }
  .chart-key strong,.rank-values { font-variant-numeric:tabular-nums; }
  .chart-key li[data-empty=true] { color:var(--muted); }
  .stage-key { grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr)); gap:8px 18px; }
  .stage-stack { position:relative; height:26px; margin:18px 0; overflow:hidden; border-radius:6px; }
  .rank-chart { display:grid; grid-template-columns: minmax(74px, max-content) minmax(45px, 1fr) auto; gap:10px; margin-top:16px; align-items:stretch; }
  .rank-chart .rank-labels,.rank-chart .rank-values { display:grid; grid-auto-rows:1fr; align-items:center; font-size:12px; line-height:1.25; }
  .rank-labels { max-width:clamp(95px,11vw,170px); color:var(--muted); }
  .rank-values { text-align:right; }
  .rank-plot,.daily-canvas { position:relative; min-width:0; }
  .analytics-grid .daily-panel { grid-column:1/-1; }
  .daily-canvas { height:120px; margin-top:14px; }
  .daily-panel .visual-header strong { font-variant-numeric:tabular-nums; font-size:18px; white-space:nowrap; }
  @media(max-width:980px) { .analytics-grid { grid-template-columns:minmax(0,1fr); } }
  @media(max-width:480px) { .stage-key { grid-template-columns:minmax(0,1fr); } .ring-layout {gap:15px;} }
`;
const stylesheet = document.createElement("style");
stylesheet.textContent = chartStyles;
document.head.append(stylesheet);

function ChartKey({ rows, className = "" }) {
  return (
    <ul className={"chart-key " + className}>
      {rows.map(({ label, value, color }) => (
        <li key={label} data-empty={value === 0}>
          <i aria-hidden="true" style={{ backgroundColor: color }} />
          <span>{label}</span>
          <strong>{number.format(value)}</strong>
        </li>
      ))}
    </ul>
  );
}
function Ring({ rows, center, unit }) {
  const data = {
    labels: rows.map((r) => r.label),
    datasets: [
      {
        data: rows.map((r) => r.value),
        backgroundColor: rows.map((r) => r.color),
        borderColor: paletteColor("--paper"),
        borderWidth: 2,
        hoverOffset: 2,
        borderRadius: 3,
      },
    ],
  };
  return (
    <div className="ring-layout">
      <div className="ring-frame">
        <Doughnut
          aria-hidden="true"
          data={data}
          options={{ ...base, cutout: "76%", layout: { padding: 2 } }}
        />
        <div className="ring-label">
          <strong>{center}</strong>
          <small>{unit}</small>
        </div>
      </div>
      <ChartKey rows={rows} />
    </div>
  );
}
function Bars({ title, description, rows, emptyText }) {
  const values = rows.map((row) => row[1]);
  return (
    <article className="panel chart-panel">
      <h2>{title}</h2>
      <p>{description}</p>
      {values.some((value) => value > 0) ? (
        <div className="rank-chart">
          <div className="rank-labels">
            {rows.map(([label]) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <div
            className="rank-plot"
            style={{ height: Math.max(84, rows.length * 37) }}
          >
            <Bar
              aria-label={rows
                .map(([label, value]) => label + ": " + value)
                .join(". ")}
              role="img"
              data={{
                labels: rows.map((row) => row[0]),
                datasets: [
                  {
                    label: title,
                    data: values,
                    backgroundColor: pink,
                    borderRadius: 4,
                    barThickness: 9,
                  },
                ],
              }}
              options={{
                ...base,
                indexAxis: "y",
                layout: { padding: 0 },
                scales: {
                  x: { display: false, beginAtZero: true },
                  y: { display: false, offset: true },
                },
              }}
            />
          </div>
          <div className="rank-values">
            {rows.map(([label, value]) => (
              <strong key={label}>{number.format(value)}</strong>
            ))}
          </div>
        </div>
      ) : (
        <p className="empty-note">{emptyText}</p>
      )}
    </article>
  );
}
function Coverage({ total, assigned }) {
  return (
    <article className="panel chart-panel">
      <h2>Cobertura de atendimento</h2>
      <p>Clientes com atendente na seleção atual</p>
      {total ? (
        <Ring
          rows={[
            { label: "Com atendente", value: assigned, color: pink },
            { label: "Sem atendente", value: total - assigned, color: muted },
          ]}
          center={decimal.format((100 * assigned) / total) + "%"}
          unit="com atendente"
        />
      ) : (
        <p className="empty-note">Nenhum cliente nesta seleção.</p>
      )}
    </article>
  );
}

function Overview({ docs, marks, storage, onOpen, category, onCategory }) {
  const types = [...new Set(docs.map((d) => d.category))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  const records = category ? docs.filter((d) => d.category === category) : docs;
  const clients = new Set(records.map((d) => d.client));
  const owners = new Map();
  for (const m of marks.filter((m) => m.role === "vendedor")) {
    if (!owners.has(m.client)) owners.set(m.client, []);
    owners.get(m.client).push(m.name);
  }
  const assigned = [...clients].filter((id) => owners.has(id)).length;
  const categories = new Map();
  for (const d of records)
    categories.set(d.category, (categories.get(d.category) || 0) + 1);
  return (
    <>
      <div className="overview-filter">
        <span>Tipo de documento</span>
        <div
          className="chips"
          role="group"
          aria-label="Filtrar visão geral por tipo"
        >
          {["", ...types].map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={category === type}
              onClick={() => onCategory(type)}
            >
              {type || "Todos"}
            </button>
          ))}
        </div>
      </div>
      <div className="metrics">
        <Metric
          label="Clientes"
          value={number.format(clients.size)}
          detail="Na seleção atual"
          icon="users"
        />
        <Metric
          label="Documentos"
          value={number.format(records.length)}
          detail="Disponíveis para consulta"
          icon="file"
        />
        <Metric
          label="Sem atendente"
          value={number.format(clients.size - assigned)}
          detail="Aguardando atribuição"
          icon="clock"
        />
        {storage && (
          <Metric
            label="Armazenamento"
            value={bytes(storage.used)}
            detail={"de " + bytes(storage.quotaBytes) + " da empresa"}
            icon="storage"
          />
        )}
      </div>
      <div className="chart-grid">
        <Bars
          title="Documentos por tipo"
          description="Quantidade de documentos na seleção"
          rows={[...categories].sort((a, b) => b[1] - a[1])}
          emptyText="Ainda não há documentos para exibir."
        />
        <Coverage total={clients.size} assigned={assigned} />
      </div>
      <section className="panel document-panel">
        <div className="panel-heading">
          <h2>Documentos da carteira</h2>
          <span>
            {Math.min(5, records.length)} de {number.format(records.length)}
          </span>
        </div>
        {records.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {["Cliente", "Tipo de documento", "Emissão", "Atendente"].map(
                    (h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {records.slice(0, 5).map((d) => (
                  <tr key={d.id}>
                    <td>
                      <button className="text-action" onClick={() => onOpen(d)}>
                        {d.data.nome || d.label}
                      </button>
                    </td>
                    <td>{d.category}</td>
                    <td>{d.issued?.split("-").reverse().join("/") || "—"}</td>
                    <td>
                      {owners.get(d.client)?.join(", ") || "Sem atendente"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty-note">
            Abra um documento no leitor conectado para iniciar sua carteira.
          </p>
        )}
      </section>
    </>
  );
}

window.renderOverview = (element, props) =>
  mount(element, <Overview {...props} />);
window.renderAdminCharts = (element, access, plans, daily) =>
  mount(
    element,
    <div className="analytics-grid">
      {daily && <DailyActivity daily={daily} />}
      <article className="panel chart-panel">
        <h2>Presença dos usuários</h2>
        <span className="visual-subtitle">
          Aplicativo e portal · últimos 90 segundos
        </span>
        <Ring
          rows={access.map(([label, value], i) => ({
            label,
            value,
            color: ["#6ad2c5", "#79b8ff", muted, pink][i],
          }))}
          center={access.reduce((n, row) => n + row[1], 0)}
          unit="contas"
        />
      </article>
      <Bars
        title="Vigência das assinaturas"
        description="Empresas por prazo de acesso"
        rows={plans}
        emptyText="Nenhuma empresa cadastrada."
      />
    </div>,
  );
window.clearPortalComponent = (element) => {
  roots.get(element)?.unmount();
  roots.delete(element);
};

function DocumentsFlow({ documents }) {
  const rows = [
    {
      label: "Em processamento",
      value: documents.processando,
      color: "#ef7994",
    },
    { label: "Terminados", value: documents.terminado, color: "#73cbb3" },
    { label: "Em falha", value: documents.falha, color: "#efb767" },
    { label: "Sem andamento", value: documents.semEstado, color: muted },
  ];
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  return (
    <article className="panel chart-panel">
      <h2>Andamento dos documentos</h2>
      {total ? (
        <Ring
          rows={rows}
          center={number.format(total)}
          unit={total === 1 ? "documento" : "documentos"}
        />
      ) : (
        <p className="empty-note">Nenhum documento nesta categoria.</p>
      )}
    </article>
  );
}
function ClientStages({ stages, onStage }) {
  const rows = stages.map(([label, value], index) => ({
    label,
    value,
    color:
      label === "Sem estado"
        ? muted
        : palette[(index + palette.length - 1) % palette.length],
  }));
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return (
    <article className="panel chart-panel">
      <div className="visual-header">
        <h2>Clientes por estado</h2>
        <span className="visual-subtitle">
          {number.format(total)} {total === 1 ? "cliente" : "clientes"}
        </span>
      </div>
      {total ? (
        <>
          <div className="stage-stack">
            <Bar
              aria-hidden="true"
              data={{
                labels: ["Clientes"],
                datasets: rows.map((row) => ({
                  label: row.label,
                  data: [row.value],
                  backgroundColor: row.color,
                  categoryPercentage: 1,
                  barPercentage: 1,
                })),
              }}
              options={{
                ...base,
                indexAxis: "y",
                scales: {
                  x: { stacked: true, display: false, max: total },
                  y: { stacked: true, display: false },
                },
              }}
            />
          </div>
          <p className="stage-instruction">
            Selecione um estado para consultar os clientes.
          </p>
          <div className="stage-list">
            {rows.map(({ label, value, color }, i) => (
              <button
                key={label}
                type="button"
                disabled={!value}
                onClick={() => onStage(i)}
              >
                <i style={{ backgroundColor: color }} />
                <span>{label}</span>
                <strong>{number.format(value)}</strong>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="empty-note">Nenhum cliente nesta categoria.</p>
      )}
    </article>
  );
}
const dayLabel = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
});
function DailyActivity({ daily, period = 30, today }) {
  const days = new Map(
    daily.map(({ day, opens }) => [Date.parse(day + "T00:00:00Z"), opens]),
  );
  const labels = [],
    values = [];
  // O relatório devolve apenas dias com abertura, em ordem cronológica.
  if (days.size) {
    const first =
        today == null
          ? Math.min(...days.keys())
          : today - (period - 1) * 86400000,
      last = today ?? Math.max(...days.keys());
    for (let day = first; day <= last; day += 86400000) {
      labels.push(dayLabel.format(day));
      values.push(days.get(day) || 0);
    }
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  return (
    <article className="panel chart-panel daily-panel">
      <div className="visual-header">
        <div>
          <h2>Aberturas por dia</h2>
          <span className="visual-subtitle">Últimos {period} dias</span>
        </div>
        {total > 0 && (
          <strong>
            {number.format(total)}{" "}
            <span className="visual-subtitle">
              {total === 1 ? "abertura" : "aberturas"}
            </span>
          </strong>
        )}
      </div>
      {total ? (
        <div className="daily-canvas">
          <Bar
            role="img"
            aria-label={labels
              .map((day, i) => day + ": " + values[i])
              .join(". ")}
            data={{
              labels,
              datasets: [
                {
                  label: "Aberturas",
                  data: values,
                  backgroundColor: pink,
                  borderRadius: 4,
                  maxBarThickness: 28,
                },
              ],
            }}
            options={{
              ...base,
              scales: {
                x: {
                  grid: { display: false },
                  border: { display: false },
                  ticks: {
                    color: paletteColor("--muted"),
                    maxRotation: 0,
                    autoSkip: true,
                    maxTicksLimit: 8,
                  },
                },
                y: {
                  beginAtZero: true,
                  border: { display: false },
                  ticks: { color: paletteColor("--muted"), precision: 0, maxTicksLimit: 4 },
                  grid: { color: paletteColor("--line"), drawTicks: false },
                },
              },
            }}
          />
        </div>
      ) : (
        <p className="empty-note">Nenhuma abertura registrada no período.</p>
      )}
    </article>
  );
}
function Activity({ daily, stages, documents, summary }) {
  const total = Object.values(documents).reduce((sum, n) => sum + n, 0);
  const [period, setPeriod] = React.useState(30);
  const today = Math.floor((Date.now() - 10800000) / 86400000) * 86400000;
  const lastDays = daily?.filter(
    (d) => Date.parse(d.day + "T00:00:00Z") >= today - (period - 1) * 86400000,
  );
  return (
    <>
      <div className="metrics">
        <Metric
          label="Clientes"
          value={number.format(summary.clients)}
          detail={number.format(summary.assigned) + " com responsável"}
          icon="users"
        />
        <Metric
          label="Documentos"
          value={number.format(total)}
          detail={number.format(documents.processando) + " em processamento"}
          icon="file"
        />
        <Metric
          label="Concluídos"
          value={
            total
              ? decimal.format((100 * documents.terminado) / total) + "%"
              : "—"
          }
          detail={
            number.format(documents.terminado) +
            " de " +
            number.format(total) +
            (total === 1 ? " documento" : " documentos")
          }
          icon="clock"
        />
      </div>
      <div className="analytics-grid">
        <div className="activity-column">
          <DocumentsFlow documents={documents} />
          {daily && (
            <article className="panel activity-volume">
              <h2>Alcance em 30 dias</h2>
              <dl>
                <div>
                  <dt>PDFs distintos abertos</dt>
                  <dd>{number.format(summary.opened ?? 0)}</dd>
                </div>
                <div>
                  <dt>Clientes atendidos</dt>
                  <dd>{number.format(summary.served ?? 0)}</dd>
                </div>
              </dl>
            </article>
          )}
        </div>
        <ClientStages stages={stages} onStage={summary.onStage} />
        {daily && (
          <div className="activity-days">
            <div className="chips" aria-label="Período de aberturas">
              {[7, 30].map((p) => (
                <button
                  key={p}
                  aria-pressed={period === p}
                  onClick={() => setPeriod(p)}
                >
                  {p} dias
                </button>
              ))}
            </div>
            <DailyActivity daily={lastDays} period={period} today={today} />
          </div>
        )}
      </div>
    </>
  );
}
window.renderActivityCharts = (
  element,
  daily,
  stages,
  documents,
  summary = { clients: stages.reduce((n, row) => n + row[1], 0), assigned: 0 },
) => mount(element, <Activity {...{ daily, stages, documents, summary }} />);
