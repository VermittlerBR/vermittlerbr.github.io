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
const online = (u) => u.session && u.seen >= report.onlineSince;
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
    ["Empresas", report.companies.length],
    ["Usuários", report.users.length],
    ["PDFs armazenados", documents],
    ["Sessões iniciadas", report.users.filter((u) => u.session).length],
  ];
  el("totals").replaceChildren(
    ...metrics.map(([label, value]) => {
      const card = node("div");
      card.append(node("small", label), node("strong", number.format(value)));
      return card;
    }),
  );
  el("companies").replaceChildren(
    ...report.companies.map((c) => {
      const card = node("article", undefined, "company");
      const progress = node("progress");
      progress.max = report.quotaBytes;
      progress.value = c.bytes + c.reserved;
      progress.setAttribute("aria-label", "Armazenamento de " + c.name);
      card.append(
        node("h3", c.name),
        node("small", c.login),
        progress,
        node("strong", size(c.bytes) + " de " + size(report.quotaBytes)),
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
        el("search").value = el("filter").value = "";
        drawAccounts();
        companyFilter.focus();
        companyFilter.scrollIntoView({ block: "center" });
      };
      card.append(team);
      return card;
    }),
  );
  if (!report.companies.length)
    el("companies").append(node("p", "Nenhuma empresa cadastrada."));
  el("updated").textContent = "Atualizado em " + date.format(report.at);
  drawAccounts();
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
    if (el("companyFilter").value && el("companyFilter").value !== u.tenant)
      return false;
    const owner = companyNames.get(u.tenant);
    return (
      searchText(
        [u.name, u.login, roles[u.role], owner?.name, owner?.login].join(" "),
      ).includes(needle) &&
      (!filter ||
        (filter === "session" && u.session) ||
        (filter === "online" && online(u)) ||
        (filter === "disabled" && (u.disabled || u.companyDisabled)))
    );
  });
  const container = el("accounts");
  container.replaceChildren();
  if (!rows.length) {
    container.append(
      node(
        "p",
        report.users.length
          ? "Nenhum usuário corresponde ao filtro."
          : "Nenhum usuário cadastrado.",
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
    const action = node(
      "button",
      u.disabled ? "Reativar" : "Desativar",
      "secondary",
    );
    action.setAttribute("aria-label", action.textContent + " " + u.login);
    action.onclick = () => changeAccess(u, action);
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
let latest = 0;
async function refresh() {
  const request = ++latest,
    token = adminToken;
  el("refresh").disabled = true;
  try {
    const data = await post("admin/overview");
    if (!adminToken || token !== adminToken || request !== latest) return;
    report = data;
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
  for (const id of ["totals", "accounts", "companies"])
    el(id).replaceChildren();
  el("search").value = el("filter").value = "";
  el("companyFilter").replaceChildren(new Option("Todas as empresas", ""));
  el("updated").textContent = "Carregando indicadores…";
  if (adminToken) refresh();
});
el("refresh").onclick = () => {
  statusText("");
  refresh();
};
el("search").oninput = el("filter").onchange = drawAccounts;

el("companyFilter").onchange = drawAccounts;
