"use strict";
let report;
let companyNames = new Map();
const roles = { dono: "Dono", vendedor: "Atendente", digitador: "Operacional" };
const number = new Intl.NumberFormat("pt-BR");
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});
function size(bytes) {
  for (const [factor, unit] of [
    [1e9, "GB"],
    [1e6, "MB"],
    [1e3, "kB"],
  ]) {
    if (bytes >= factor) return decimal.format(bytes / factor) + " " + unit;
  }
  return number.format(bytes) + " B";
}
function node(tag, value, className) {
  const item = document.createElement(tag);
  if (value !== undefined) item.textContent = value;
  if (className) item.className = className;
  return item;
}
const online = (u) =>
  u.session && Math.max(u.seen, u.siteSeen || 0) >= report.onlineSince;
// Dados agregados do relatório atual; não representam séries históricas.
function drawAdminCharts() {
  const charts = el("adminCharts");
  const expired = report.companies.filter((c) => c.until_ms <= report.at);
  const due = report.companies.filter(
    (c) => c.until_ms > report.at && c.until_ms <= report.at + 7 * 86400000,
  );
  const full = report.companies.filter(
    (c) => c.bytes + c.reserved >= 0.85 * c.quota,
  );
  const alerts = el("alerts");
  alerts.replaceChildren();
  for (const [list, label, view, field] of [
    [due, "Vence em até 7 dias", "adminPlans", "planSearch"],
    [
      full,
      "Armazenamento acima de 85% ou no limite",
      "adminStorage",
      "storageSearch",
    ],
    [expired, "Sem vigência", "adminPlans", "planSearch"],
  ])
    for (const c of list) {
      const item = node("button", undefined, "secondary");
      item.append(node("strong", c.name), node("span", label + "  →"));
      item.onclick = () => filterCompany(view, field, c);
      alerts.append(item);
    }
  if (!alerts.childElementCount)
    alerts.append(node("p", "Nenhum alerta de prazo ou armazenamento.", "empty-note"));
  const enabled = report.users.filter((u) => !u.disabled && !u.companyDisabled);
  window.renderAdminCharts(
    charts,
    [
      [
        "Online",
        report.users.filter(
          (u) => online(u) && !u.disabled && !u.companyDisabled,
        ).length,
      ],
      [
        "Sessão sem atividade recente",
        enabled.filter((u) => u.session && !online(u)).length,
      ],
      ["Sem sessão", enabled.filter((u) => !u.session).length],
      ["Desativados", report.users.length - enabled.length],
    ],
    [
      ["Mais de 7 dias", report.companies.length - expired.length - due.length],
      ["Até 7 dias", due.length],
      ["Sem vigência", expired.length],
    ],
    report.daily,
  );
}
function drawOverview() {
  companyNames = new Map(report.companies.map((c) => [c.id, c]));
  const companyFilter = el("companyFilter"),
    selected = companyFilter.value;
  companyFilter.replaceChildren(
    new Option("Todas as empresas", ""),
    ...report.companies.map((c) => new Option(c.name + " · " + c.login, c.id)),
  );
  if (companyNames.has(selected)) companyFilter.value = selected;
  const documents = report.companies.reduce((sum, c) => sum + c.documents, 0);
  const metrics = [
    ["Empresas", report.companies.length, "adminLimits", "storage"],
    ["Usuários", report.users.length, "adminUsers", "users"],
    ["PDFs armazenados", documents, "adminStorage", "file"],
    ["Online agora", report.users.filter(online).length, "adminUsers", "clock"],
  ];
  el("totals").replaceChildren(
    ...metrics.map(([label, value, view, icon]) => {
      const card = node("button", undefined, "metric-card");
      const title = node("span", label, "metric-heading");
      const glyph = node("span", "", "metric-icon");
      glyph.dataset.icon = icon;
      title.append(glyph);
      card.append(title, node("strong", number.format(value)));
      card.onclick = () => {
        if (view === "adminUsers")
          clearUsers(label === "Online agora" ? "online" : "");
        showAdmin(view);
      };
      return card;
    }),
  );
  el("guests").replaceChildren(
    ...[
      ["Instalações", report.guests.installs],
      ["Aberturas de PDF", report.guests.opens],
      ["Horas de uso", Math.round(report.guests.seconds / 360) / 10],
    ].map(([label, value]) => {
      const cell = node("div");
      cell.append(node("dt", label), node("dd", number.format(value)));
      return cell;
    }),
  );
  drawAdminCharts();
  el("companies").replaceChildren(
    ...report.companies.map((c) => {
      const card = node("article", undefined, "company");
      card.dataset.terms = searchText([c.name, c.owner, c.login].join(" "));
      const progress = node("progress");
      progress.max = c.quota;
      progress.value = c.bytes + c.reserved;
      progress.setAttribute("aria-label", "Armazenamento de " + c.name);
      card.append(
        node("h3", c.name),
        node("small", "Dono · " + c.owner + " · " + c.login),
        node(
          "small",
          report.users.filter(
            (u) =>
              u.tenant === c.id &&
              u.session &&
              u.siteSeen >= report.onlineSince,
          ).length +
            " online no site · " +
            c.openedDocuments +
            " documentos abertos em 30 dias",
        ),
        progress,
        node("strong", size(c.bytes) + " de " + size(c.quota)),
        node(
          "small",
          size(Math.max(0, c.quota - c.bytes - c.reserved)) + " livres",
        ),
        node("small", number.format(c.documents) + " PDFs armazenados"),
      );
      if (c.reserved)
        card.append(
          node("small", size(c.reserved) + " reservados para envios pendentes"),
        );
      if (c.unmeasured)
        card.append(
          node("small", c.unmeasured + " PDF(s) com tamanho a conferir"),
        );
      const team = node("button", "Ver equipe", "secondary");
      team.setAttribute(
        "aria-label",
        "Ver equipe de " + c.name + " (" + c.login + ")",
      );
      team.onclick = () => {
        companyFilter.value = c.id;
        showAdmin("adminUsers");
        el("roleFilter").value = el("search").value = el("filter").value = "";
        drawAccounts();
        companyFilter.focus();
        companyFilter.scrollIntoView({ block: "center" });
      };
      const limits = node("button", "Ajustar limites", "secondary");
      limits.onclick = () => filterCompany("adminLimits", "limitSearch", c);
      const actions = node("div", "", "admin-actions");
      actions.append(team, limits);
      card.append(actions);
      return card;
    }),
  );
  if (!report.companies.length)
    el("companies").append(node("p", "Nenhuma empresa cadastrada.", "empty-note"));
  el("updated").textContent = "Atualizado em " + date.format(report.at);
  drawAccounts();
  companyPanels();
}
function searchText(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
function drawAccounts() {
  if (!report) return;
  const needle = searchText(el("search").value.trim()),
    filter = el("filter").value;
  const rows = report.users.filter((u) => {
    if (el("roleFilter").value && el("roleFilter").value !== u.role)
      return false;
    if (el("companyFilter").value && el("companyFilter").value !== u.tenant)
      return false;
    const owner = companyNames.get(u.tenant);
    return (
      searchText(
        [u.name, u.login, roles[u.role], owner?.name, owner?.login].join(" "),
      ).includes(needle) &&
      (!filter ||
        (filter === "offline" && !u.session) ||
        (filter === "session" && u.session) ||
        (filter === "online" &&
          !u.disabled &&
          !u.companyDisabled &&
          online(u)) ||
        (filter === "disabled" && (u.disabled || u.companyDisabled)))
    );
  });
  const order = el("order").value;
  if (order !== "name") rows.sort((a, b) => b[order] - a[order]);
  el("matches").textContent =
    rows.length + " de " + report.users.length + " usuários";
  const container = el("accounts");
  container.replaceChildren();
  if (!rows.length) {
    container.append(
      node(
        "p",
        report.users.length
          ? "Nenhum usuário corresponde ao filtro."
          : "Nenhum usuário cadastrado.",
        "empty-note",
      ),
    );
    return;
  }
  const headings = [
    "Usuário / empresa",
    "Acesso",
    "PDFs enviados",
    "Uso em 30 dias",
    "Gerenciar",
  ];
  const table = node("table"),
    head = table.createTHead().insertRow(),
    body = table.createTBody();
  for (const title of headings) {
    const th = node("th", title);
    th.scope = "col";
    head.append(th);
  }
  for (const u of rows) {
    const row = body.insertRow(),
      account = row.insertCell();
    account.append(
      node("strong", u.name),
      node("small", u.login),
      node("small", roles[u.role] + " · " + companyNames.get(u.tenant)?.name),
    );
    const access = row.insertCell(),
      blocked = u.disabled || u.companyDisabled;
    const state = blocked
      ? u.disabled
        ? "Desativado"
        : "Empresa desativada"
      : online(u)
        ? "Online agora"
        : u.session
          ? "Sessão iniciada"
          : "Sem sessão";
    access.append(
      node(
        "span",
        state,
        "state " + (blocked ? "off" : online(u) ? "online" : ""),
      ),
    );
    if (u.seen) access.append(node("small", "Visto em " + date.format(u.seen)));
    const docs = row.insertCell();
    docs.dataset.label = headings[2];
    docs.append(
      node("strong", number.format(u.documents)),
      node("small", size(u.bytes)),
    );
    const usage = row.insertCell();
    usage.dataset.label = headings[3];
    usage.append(
      node("strong", number.format(u.actions) + " ações"),
      node("small", u.opens + " aberturas · " + u.completions + " conclusões"),
    );
    const action = node("button", "Gerenciar", "secondary");
    action.setAttribute("aria-label", "Gerenciar " + u.login);
    action.onclick = () => userPanel(u, action);
    row.insertCell().append(action);
  }
  container.append(
    table,
    node(
      "small",
      "Cada PDF conta para quem enviou o arquivo primeiro. Online agora indica contato com o servidor nos últimos 90 segundos.",
    ),
  );
}
el("retentionForm").onsubmit=async e=>{
  e.preventDefault();
  const days=el("retentionDays").valueAsNumber;
  if (days<report.retention.days && !confirm("Reduzir o prazo também antecipa as exclusões pendentes. Confirmar?")) return;
  try {await post("admin/retention",{days}); await refresh(); statusText("Prazo de exclusão atualizado.");}
  catch(error){statusText(error.message);}
};
let latest = 0;
async function refresh() {
  const request = ++latest,
    token = adminToken;
  el("refresh").disabled = true;
  try {
    const pending = post("admin/overview");
    const [data] = await Promise.all(["adminCharts","companies","accounts","subscriptions","limits"]
      .map(id=>withSkeleton(el(id),pending)));
    if (!adminToken || token !== adminToken || request !== latest) return;
    report = data;
    agentSetup();
    const r=data.retention;
    if (r) {
      el("retentionDays").value=r.days;
      el("retentionStats").textContent=r.removed+" duplicatas removidas · "+r.saved.toLocaleString("pt-BR")+" bytes economizados · "+r.pending+" exclusões pendentes";
    }
    drawOverview();
  } catch (error) {
    if (request === latest) statusText(error.message);
    if (adminToken && request === latest)
      el("updated").textContent = "Falha ao atualizar. Tente novamente.";
  } finally {
    if (request === latest) el("refresh").disabled = false;
  }
}
async function changeAccess(u, button) {
  const disable = !u.disabled;
  let question =
    (disable ? "Desativar" : "Reativar") +
    " o acesso de " +
    u.name +
    " (" +
    u.login +
    ")?";
  if (disable)
    question +=
      u.role === "dono"
        ? " Toda a equipe perderá o acesso remoto."
        : " A sessão deste usuário será encerrada.";
  if (!confirm(question)) return;
  button.disabled = true;
  try {
    await post("admin/access", { id: u.id, disabled: disable });
    closePanel();
    statusText(disable ? "Acesso desativado." : "Acesso reativado.");
    await refresh();
  } catch (error) {
    statusText(error.message);
  } finally {
    button.disabled = false;
  }
}
window.addEventListener("admin-session", () => {
  ++latest;
  report = null;
  companyNames.clear();
  for (const id of [
    "alerts",
    "matches",
    "totals",
    "guests",
    "accounts",
    "companies",
    "subscriptions",
    "limits",
  ])
    el(id).replaceChildren();
  el("storageSearch").value =
    el("roleFilter").value =
    el("search").value =
    el("filter").value =
    el("planSearch").value =
    el("limitSearch").value =
      "";
  if (el("adminCharts")) window.clearPortalComponent(el("adminCharts"));
  el("companyFilter").replaceChildren(new Option("Todas as empresas", ""));
  el("updated").textContent = "Carregando indicadores…";
  showAdmin("adminCustomers");
  if (adminToken) refresh();
});
el("refresh").onclick = () => {
  statusText("");
  refresh();
};
el("search").oninput = el("filter").onchange = drawAccounts;

el("companyFilter").onchange = drawAccounts;

const showAdmin = sectionMenu("adminNav");
function settingsInput(label, type, value) {
  const field = node("label", label),
    input = node("input");
  input.type = type;
  input.value = value ?? "";
  field.append(input);
  return { field, input };
}
function companyAction(label, action, variant) {
  const button = node("button", label, variant);
  button.type = "button";
  button.onclick = async () => {
    button.disabled = true;
    try {
      await action();
    } catch (error) {
      statusText(error.message);
    } finally {
      button.disabled = false;
    }
  };
  return button;
}
function companyPanels() {
  el("subscriptions").replaceChildren();
  el("limits").replaceChildren();
  if (!report.companies.length) {
    for (const id of ["subscriptions", "limits"])
      el(id).append(node("p", "Nenhuma empresa cadastrada.", "empty-note"));
  }
  for (const c of report.companies) {
    const terms = searchText([c.name, c.owner, c.login].join(" "));
    const save = async (operation, fields = {}) => {
      await post("admin/company", {
        tenant: c.id,
        operation,
        previous: c.until_ms,
        ...fields,
      });
      await refresh();
      statusText("Empresa atualizada.");
    };
    const sub = node("article", undefined, "manage-card"),
      paid = settingsInput(
        "Data do último pagamento efetivado",
        "date",
        c.paid,
      );
    sub.append(
      node("h3", c.name),
      node("small", c.owner + " · " + c.login),
      node(
        "p",
        (c.until_ms > report.at
          ? "Acesso ativo até " + date.format(c.until_ms)
          : "Acesso sem vigência") +
          " · Último pagamento: " +
          (c.paid?.split("-").reverse().join("/") || "não registrado"),
      ),
      paid.field,
      companyAction("Conceder mais um mês", async () => {
        if (!paid.input.value) throw Error("Informe a data do pagamento.");
        if (confirm("Acrescentar um mês de acesso a " + c.name + "?"))
          await save("month", { paid: paid.input.value });
      }),
      companyAction("Revogar acesso", async () => {
        if (
          confirm("Encerrar as sessões e revogar o acesso de " + c.name + "?")
        )
          await save("revoke");
      }, "danger"),
    );
    sub.dataset.terms = terms;
    el("subscriptions").append(sub);
    const limit = node("article", undefined, "manage-card"),
      companyName = settingsInput("Nome da empresa", "text", c.name),
      storage = settingsInput(
        "Armazenamento total (GB)",
        "number",
        c.quota / 1e9,
      ),
      seats = settingsInput(
        "Limite de funcionários",
        "number",
        c.seats === -1 ? "" : c.seats,
      ),
      unlimited = settingsInput("Sem limite de funcionários", "checkbox", "");
    unlimited.input.checked = c.seats === -1;
    seats.input.disabled = unlimited.input.checked;
    unlimited.input.onchange = () =>
      (seats.input.disabled = unlimited.input.checked);
    seats.input.min = 0;
    storage.input.min = "0.001";
    storage.input.step = "0.001";
    limit.append(
      node("h3", c.name),
      node("small", "Dono · " + c.owner + " · " + c.login),
      node(
        "small",
        report.users.filter((u) => u.tenant === c.id && u.role !== "dono")
          .length +
          " funcionários · " +
          (c.seats === -1 ? "sem limite" : c.seats + " vagas") +
          " · " +
          size(c.bytes) +
          " usados",
      ),
      companyName.field,
      storage.field,
      seats.field,
      unlimited.field,
      companyAction("Salvar limites", async () => {
        if (
          !companyName.input.value.trim() ||
          !storage.input.value ||
          !storage.input.reportValidity() ||
          (!unlimited.input.checked &&
            (!seats.input.value || !seats.input.reportValidity()))
        )
          throw Error("Preencha os limites.");
        await save("limits", {
          companyName: companyName.input.value,
          quota: Math.round(storage.input.valueAsNumber * 1e9),
          seats: unlimited.input.checked ? -1 : seats.input.valueAsNumber,
        });
      }),
    );
    limit.dataset.terms = terms;
    el("limits").append(limit);
  }
  for (const [field, list] of [
    ["storageSearch", "companies"],
    ["planSearch", "subscriptions"],
    ["limitSearch", "limits"],
  ]) {
    const input = el(field),
      root = el(list);
    const note = node(
      "p",
      "Nenhuma empresa corresponde à busca.",
      "empty-note",
    );
    note.setAttribute("role", "status");
    root.append(note);
    function filterCompanies() {
      let found = 0;
      for (const card of root.querySelectorAll("[data-terms]")) {
        card.hidden = !card.dataset.terms.includes(
          searchText(input.value.trim()),
        );
        if (!card.hidden) found++;
      }
      note.hidden = found > 0 || !report.companies.length;
    }
    input.oninput = filterCompanies;
    filterCompanies();
  }
}

function filterCompany(view, field, company) {
  showAdmin(view);
  el(field).value = company.login;
  el(field).oninput();
  el(field).focus();
}
function clearUsers(filter = "") {
  el("search").value = el("companyFilter").value = el("roleFilter").value = "";
  el("order").value = "name";
  el("filter").value = filter;
  drawAccounts();
}
el("clearFilters").onclick = () => clearUsers();
el("order").onchange = el("roleFilter").onchange = drawAccounts;

function userPanel(u, trigger) {
  const company = companyNames.get(u.tenant);
  const box = node("div", "", "user-detail");
  box.append(
    node("strong", u.login),
    node("small", roles[u.role] + " · " + company.name),
  );
  const summary = node("dl");
  for (const [label, value] of [
    [
      "Assinatura",
      company.until_ms > report.at
        ? "Até " + date.format(company.until_ms)
        : "Sem vigência",
    ],
    ["Último contato", u.seen ? date.format(u.seen) : "Sem registro"],
    [
      "Última visita ao site",
      u.siteSeen ? date.format(u.siteSeen) : "Sem registro",
    ],
    ["PDFs enviados", u.documents + " · " + size(u.bytes)],
    ["Aberturas em 30 dias", u.opens],
    ["Conclusões em 30 dias", u.completions],
  ]) {
    const cell = node("div");
    cell.append(node("dt", label), node("dd", value));
    summary.append(cell);
  }
  box.append(summary);
  if (u.companyDisabled && !u.disabled)
    box.append(
      node(
        "p",
        "A empresa está desativada. O acesso depende da reativação do dono.",
      ),
    );
  if (u.role !== "dono" && u.upload != null) {
    const upload = settingsInput("Enviar documentos", "checkbox", "");
    const manage = settingsInput("Atuar em atendimentos", "checkbox", "");
    upload.input.checked = !!u.upload;
    manage.input.checked = !!u.manage;
    box.append(
      node("h3", "Permissões do funcionário"),
      upload.field,
      manage.field,
      companyAction("Salvar permissões", async () => {
        await post("admin/permissions", {
          id: u.id,
          upload: upload.input.checked,
          manage: manage.input.checked,
        });
        closePanel();
        await refresh();
        statusText("Permissões atualizadas.");
      }),
    );
  }
  const actions = node("div", "", "admin-actions");
  if (u.session) {
    const end = companyAction("Encerrar sessão", async () => {
      if (!confirm("Desconectar " + u.login + " do aplicativo e do site?"))
        return;
      await post("admin/end-session", { id: u.id });
      closePanel();
      await refresh();
      statusText("Sessão encerrada.");
    });
    end.className = "danger";
    actions.append(end);
  }
  const access = node(
    "button",
    u.disabled ? "Reativar acesso" : "Desativar acesso",
    u.disabled ? "secondary" : "danger",
  );
  access.onclick = () => changeAccess(u, access);
  actions.append(access);
  box.append(node("h3", "Acesso à conta"), actions);
  openPanel(u.name, box, trigger);
}
let savedAdmin;
try {
  savedAdmin = sessionStorage.getItem(adminKey);
} catch {}
adminView(savedAdmin);
