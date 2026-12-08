const el = (id) => document.getElementById(id);
const key = "consignacoes.session";
let session,
  profile,
  docs = [],
  marks = [];
function leave(message = "") {
  window.dispatchEvent(new Event("workspace-logout"));
  session = null;
  localStorage.removeItem(key);
  el("desk").hidden = el("exit").hidden = true;
  el("entry").hidden = false;
  docs = [];
  el("query").value = el("category").value = el("assignment").value = "";
  marks = [];
  profile = null;
  for (const id of ["card", "docs", "activityReport", "employees"])
    el(id).replaceChildren();
  el("status").textContent = message;
  if (message) window.alert("✕  " + message);
}
window.addEventListener("storage", (event) => {
  if (event.key === key && session && !event.newValue) leave();
});
function report(e) {
  el("status").textContent = e.message;
}
async function api(path, body, pdf = false) {
  const started = session;
  const headers = {};
  if (session) headers.Authorization = "Bearer " + session.token;
  if (body) headers["Content-Type"] = "application/json";
  const r = await fetch(window.API_ORIGIN + "/api/" + path, {
    method: body ? "POST" : "GET",
    headers,
    body: body && JSON.stringify(body),
  });
  if (session !== started) throw Error("Sessão alterada.");
  if (!r.ok) {
    const message = (await r.json()).error;
    if (session && (r.status === 401 || r.status === 402)) leave(message);
    throw Error(message);
  }
  return pdf ? r.blob() : r.json();
}
function form(id, handler) {
  el(id).onsubmit = async (event) => {
    event.preventDefault();
    el("status").textContent = "";
    const submit = event.submitter || el(id).querySelector("button");
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      await handler(Object.fromEntries(new FormData(el(id))));
      el(id).reset();
    } catch (e) {
      report(e);
    } finally {
      submit.disabled = false;
    }
  };
}
const users = el("users");
users.append(el("fields").content.cloneNode(true));
users.insertAdjacentHTML(
  "beforeend",
  '<label>Perfil<select name="role"><option value="vendedor">Vendedor</option><option value="digitador">Digitador</option></select></label><button>Criar conta</button>',
);
form("users", async (data) => {
  await api("users", data);
  el("status").textContent = "Conta criada.";
  await refresh();
});
function button(label, action) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = () => action().catch(report);
  return b;
}
function node(tag, text, className) {
  const n = document.createElement(tag);
  n.textContent = text ?? "";
  if (className) n.className = className;
  return n;
}
const norm = (x) =>
  String(x ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const money = (x) =>
  x == null
    ? "—"
    : x.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function categoryOf(data) {
  return (
    data.categoria ||
    (data.tipo === "Consignações"
      ? "Extrato (SIAPE)"
      : data.tipo
        ? "Contracheque"
        : "Documento")
  );
}
// Resumos são calculados a partir da carteira carregada, sem dados de exemplo.
function drawPortfolioCharts(byClient) {
  let root = el("portfolioCharts");
  if (!root) {
    root = node("div", null, "portfolio-charts");
    root.id = "portfolioCharts";
    el("metrics").insertAdjacentElement("afterend", root);
  }
  root.replaceChildren();
  const categories = new Map();
  const clients = new Set();
  for (const doc of docs) {
    const category = categoryOf(doc.data);
    categories.set(category, (categories.get(category) || 0) + 1);
    clients.add(doc.client);
  }
  const assigned = [...clients].filter((client) =>
    (byClient.get(client) || []).some((mark) => mark.role === "vendedor"),
  ).length;

  function chart(title, subtitle, rows, emptyMessage) {
    const card = node("article", null, "portfolio-chart");
    card.append(node("h2", title), node("p", subtitle));
    if (!docs.length) {
      const empty = node("div", null, "portfolio-chart-empty");
      empty.append(node("span", "▥", "portfolio-chart-empty-icon"), node("span", emptyMessage));
      card.append(empty);
      return card;
    }
    const list = node("div", null, "portfolio-chart-list");
    const max = Math.max(1, ...rows.map((row) => row[1]));
    for (const [label, value] of rows) {
      const row = node("div", null, "portfolio-chart-row");
      const heading = node("div", null, "portfolio-chart-heading");
      heading.append(node("span", label), node("strong", String(value)));
      const track = node("div", null, "portfolio-chart-track");
      track.setAttribute("aria-hidden", "true");
      const fill = node("span", null, "portfolio-chart-fill");
      fill.style.width = (value / max * 100) + "%";
      track.append(fill);
      row.append(heading, track);
      list.append(row);
    }
    card.append(list);
    return card;
  }
  root.append(
    chart("Documentos por tipo", "Distribuição dos documentos da carteira", [...categories.entries()].sort((a, b) => b[1] - a[1]), "Os tipos de documento aparecerão aqui."),
    chart("Distribuição de atendimento", "Clientes com ou sem atendente na carteira", [["Com atendente", assigned], ["Sem atendente", clients.size - assigned]], "A distribuição aparecerá quando houver clientes."),
  );
}
function render() {
  const words = norm(el("query").value).trim().split(/\s+/);
  const categoryFilter = el("category").value,
    missingRole = el("assignment").value;
  el("docs").replaceChildren();
  let shown = 0;
  const profiles = new Map(),
    byClient = new Map();
  for (const mark of marks) {
    if (!byClient.has(mark.client)) byClient.set(mark.client, []);
    byClient.get(mark.client).push(mark);
  }
  for (const d of docs) {
    const signatures = byClient.get(d.client) || [];
    const category = categoryOf(d.data);
    if (
      (categoryFilter && category !== categoryFilter) ||
      (missingRole && signatures.some((m) => m.role === missingRole))
    )
      continue;
    const terms = norm(JSON.stringify([d, category, signatures]));
    if (
      !words.every(
        (w) =>
          terms.includes(w) ||
          (/^[0-9]+$/.test(w) && terms.replace(/[-./]/g, "").includes(w)),
      )
    )
      continue;
    shown++;
    let group = profiles.get(d.client);
    if (!group) {
      const row = node("li"),
        identity = node("div", null, "client-name");
      identity.append(node("strong", d.data.nome || d.label));
      for (const [role, label, empty] of [
        ["vendedor", "Atendente", "Sem atendente"],
        ["digitador", "Operacional", "Sem operacional"],
      ]) {
        const names = signatures
          .filter((m) => m.role === role)
          .map((m) => m.name);
        identity.append(
          node(
            "small",
            names.length ? label + " · " + names.join(", ") : empty,
          ),
        );
      }
      group = node("div", null, "profile-docs");
      row.append(identity, group);
      profiles.set(d.client, group);
      el("docs").append(row);
    }
    const info = node("div", null, "document-choice");
    info.append(
      button(category, () => openCard(d)),
      node(
        "small",
        [d.data.folha || d.issued, d.opened && "Aberto por " + d.opened]
          .filter(Boolean)
          .join(" · "),
      ),
    );
    group.append(info);
  }
  if (!shown)
    el("docs").append(
      node(
        "li",
        docs.length
          ? "Nenhum resultado para esta busca."
          : "Abra um extrato ou contracheque no leitor conectado para iniciar sua carteira.",
      ),
    );
  el("clearSearch").disabled = !(
    el("query").value ||
    categoryFilter ||
    missingRole
  );
  el("matches").textContent =
    profiles.size +
    (profiles.size === 1 ? " cliente" : " clientes") +
    " · " +
    shown +
    (shown === 1 ? " documento encontrado" : " documentos encontrados");
  const metric = (label, value, detail) => {
    const card = node("div", null, "metric-card");
    card.append(node("small", label), node("strong", String(value)));
    if (detail) card.append(node("small", detail));
    return card;
  };
  const clientIds = new Set(docs.map((d) => d.client));
  const unassigned = [...clientIds].filter((client) =>
    !(byClient.get(client) || []).some((mark) => mark.role === "vendedor"),
  ).length;
  el("metrics").replaceChildren(
    metric("Clientes", clientIds.size, "Na carteira"),
    metric("Documentos", docs.length, "Disponíveis para consulta"),
    metric("Sem atendente", unassigned, "Clientes aguardando atribuição"),
  );
  drawPortfolioCharts(byClient);
  if (profile?.storage) {
    const { used, quotaBytes } = profile.storage;
    const format = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
    const amount =
      used < 1000
        ? used + " B"
        : used < 1e6
          ? format.format(used / 1000) + " kB"
          : format.format(used / 1e6) + " MB";
    el("metrics").append(
      metric("Armazenamento", amount, "de " + format.format(quotaBytes / 1e9) + " GB da empresa"),
    );
  }
}
function fields(parent, title, values) {
  const box = node("section", null, "sheet");
  box.append(node("h3", title));
  const grid = node("dl", null, "grid");
  for (const [k, v] of Object.entries(values || {})) {
    const item = node("div");
    item.append(node("dt", k), node("dd", v ?? "Não informado"));
    grid.append(item);
  }
  box.append(grid);
  parent.append(box);
}
async function openCard(d) {
  const path = "docs/" + d.id + "/";
  await api(path + "open", {});
  const card = node("div"),
    data = d.data;
  el("card").replaceChildren(card);
  el("card").hidden = false;
  card.replaceChildren(node("h2", data.nome || d.label));
  const stage = node("p", "Aberto por " + profile.name);
  card.append(stage);
  fields(card, "Identificação", data.identificação || { Documento: d.label });
  if (Object.keys(data).length === 0)
    card.append(
      node(
        "p",
        "Reabra o PDF no leitor atualizado para sincronizar margens e contratos.",
      ),
    );
  else {
    if (data.nota) card.append(node("p", data.nota));
    if (data.tipo === "Contracheque SIAPE") {
      const metrics = node("div", null, "metrics");
      for (const key of ["Líquido", "Bruto", "Descontos"]) {
        const metric = node("div", key);
        metric.append(
          node(
            "strong",
            data.valores?.[key] != null
              ? "R$ " + data.valores[key]
              : "Não informado",
          ),
        );
        metrics.append(metric);
      }
      card.append(metrics);
    } else if (data.campo)
      card.append(
        node(
          "h3",
          data.campo +
            " · " +
            (data.margem == null ? "Não informada" : "R$ " + data.margem),
        ),
      );
    fields(
      card,
      data.categoria === "Contracheque"
        ? "Valores do contracheque"
        : "Margens e valores",
      data.valores,
    );
    const contracts = node("details");
    contracts.append(
      node(
        "summary",
        "Contratos e rubricas (" + (data.itens || []).length + ")",
      ),
    );
    card.append(contracts);
    for (const item of data.itens || [])
      fields(
        contracts,
        item.Contrato ? "Contrato " + item.Contrato : "Rubrica",
        item,
      );
    if (data.tipo !== "Contracheque SIAPE") await simulation(card, path, data);
  }
  const assigned = marks.filter((m) => m.client === d.client);
  card.append(
    node("h3", "Responsáveis"),
    node(
      "p",
      assigned.map((m) => m.name + " · " + m.role).join(" / ") ||
        "Sem responsável",
    ),
  );
  if (session.role !== "dono" && profile.permissions?.manage !== false) {
    card.append(
      button("Assinar atendimento", async () => {
        await api(path + "sign", {});
        await refresh();
        await openCard(d);
      }),
      button("Concluir meu atendimento", async () => {
        await api(path + "complete", {});
        stage.textContent = "Atendimento concluído.";
      }),
    );
  } else if (session.role === "dono") {
    const history = await api(path + "history");
    const list = node("details");
    list.append(node("summary", "Histórico do documento"));
    for (const h of history)
      list.append(
        node(
          "p",
          new Date(h.at).toLocaleString("pt-BR") +
            " · " +
            h.action +
            " por " +
            h.name,
        ),
      );
    card.append(list);
  }
  const pdf = button("Ver PDF original", async () => {
    const win = window.open("about:blank");
    if (!win) throw Error("Permita abrir a nova aba.");
    win.opener = null;
    try {
      const url = URL.createObjectURL(await api(path + "pdf", null, true));
      win.location.replace(url);
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (e) {
      win.close();
      throw e;
    }
  });
  pdf.className = "secondary";
  card.append(pdf);
  card.scrollIntoView({ behavior: "smooth", block: "start" });
}
async function simulation(card, path, data) {
  const box = node("details");
  box.append(node("summary", "Simular refinanciamento e cartão"));
  const f = node("form"),
    options = { lines: {} },
    result = node("div");
  for (const [key, label, value] of [
    ["origin", "Origem (% a.m.)", 2],
    ["target", "Destino (% a.m.)", 1.6],
    ["months", "Prazo em meses", 96],
    ["cost", "Custo por contrato (R$)", 0],
  ]) {
    const l = node("label", label),
      i = node("input");
    i.type = "number";
    i.step = "any";
    i.required = true;
    i.min = 0;
    i.value = value;
    l.append(i);
    f.append(l);
    i.name = key;
    options[key] = value;
    i.oninput = () => (options[key] = i.value);
  }
  const presets = Array.isArray(data.presets) ? data.presets : [];
  if (presets.length) {
    const wrap = node("label", "Preset"),
      select = node("select"),
      note = node("small");
    presets.forEach((p, index) => {
      const o = node("option", p.nome);
      o.value = index;
      select.append(o);
    });
    wrap.append(select, note);
    f.prepend(wrap);
    const apply = () => {
      const p = presets[Number(select.value)];
      for (const [key, attr] of Object.entries({
        origin: "taxa_origem",
        target: "taxa_nova",
        cost: "custo_por_contrato",
        months: "prazo",
      })) {
        options[key] = String(p[attr]).replace(",", ".");
        f.elements[key].value = options[key];
      }
      note.textContent = p.instrucao;
    };
    apply();
    select.onchange = () => {
      apply();
      calc().catch(report);
    };
  }
  const cardMargin = node("label", "Margem de cartão (R$)"),
    amount = node("input");
  amount.type = "number";
  amount.step = "0.01";
  amount.value = String(data.valores?.["Líquida Cartão"] ?? "")
    .replaceAll(".", "")
    .replace(",", ".");
  amount.oninput = () => {
    options.cardMargin = amount.value === "" ? null : Number(amount.value);
  };
  cardMargin.append(amount);
  f.append(cardMargin);
  async function calc() {
    const sim = await api(path + "simulate", options);
    result.replaceChildren(
      node("p", "Cartão · " + money(sim.card)),
      node("strong", "Troco total · " + money(sim.total)),
    );
    if (!sim.rows.length)
      result.append(node("p", "Nenhum contrato para portar."));
    for (const row of sim.rows) {
      const line = (options.lines[row.index] ??= {}),
        group = node("fieldset");
      group.append(
        node("legend", "Contrato " + row.contract),
        node(
          "p",
          "Quitação " + money(row.payoff) + " · Troco " + money(row.cash),
        ),
      );
      const label = node("label", "Incluir no total"),
        check = node("input");
      check.type = "checkbox";
      check.checked = row.selected;
      check.onchange = () => {
        line.selected = check.checked;
        calc().catch(report);
      };
      label.append(check);
      group.append(label);
      for (const [k, t] of [
        ["origin", "Origem por linha"],
        ["target", "Destino por linha"],
      ]) {
        const l = node("label", t),
          i = node("input");
        i.type = "number";
        i.step = "any";
        i.min = 0;
        i.placeholder = options[k];
        i.value = line[k] ?? "";
        i.oninput = () => {
          if (i.value === "") delete line[k];
          else line[k] = i.value;
        };
        l.append(i);
        group.append(l);
      }
      result.append(group);
    }
  }
  f.append(result, node("button", "Recalcular"));
  f.onsubmit = (e) => {
    e.preventDefault();
    calc().catch(report);
  };
  box.append(f);
  card.append(box);
  await calc();
}
async function refresh() {
  const [records, assigned, me] = await Promise.all([
    api("docs"),
    api("marks"),
    api("me"),
    api("site/ping"),
  ]);
  profile = me;
  session.role = me.role;
  docs = records.map(({ sheet, ...d }) => ({
    ...d,
    data: JSON.parse(sheet || "{}"),
  }));
  const categorySelect = el("category"),
    previous = categorySelect.value;
  const categories = [...new Set(docs.map((d) => categoryOf(d.data)))].sort(
    (a, b) => a.localeCompare(b, "pt-BR"),
  );
  categorySelect.replaceChildren(
    new Option("Todos os documentos", ""),
    ...categories.map((c) => new Option(c, c)),
  );
  if (categories.includes(previous)) categorySelect.value = previous;
  marks = assigned;
  el("profile").textContent = me.name + " · " + me.role;
  el("avatar").hidden = !me.photo;
  if (me.photo) el("avatar").src = me.photo;
  el("profileForm").elements.name.value = me.name;
  el("profileForm").elements.login.value = me.email;
  el("team").hidden = me.role !== "dono";
  el("desk").hidden = el("exit").hidden = false;
  el("entry").hidden = true;
  el("employeeTab").hidden = me.role !== "dono";
  el("tenantName").textContent = me.company?.name || me.name;
  await updateWorkspace(me);
  render();
}
async function connect(data) {
  session = data;
  localStorage.setItem(key, JSON.stringify(data));
  await refresh();
}
form("login", async (data) => connect(await api("login", data)));
el("profileForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const data = Object.fromEntries(new FormData(e.target)),
      file = data.photo;
    data.photo = profile.photo;
    if (file.size) {
      if (file.size > 8e6) throw Error("Use uma imagem de até 8 MB.");
      const img = await createImageBitmap(file),
        canvas = document.createElement("canvas");
      canvas.width = canvas.height = 160;
      const side = Math.min(img.width, img.height);
      canvas
        .getContext("2d")
        .drawImage(
          img,
          (img.width - side) / 2,
          (img.height - side) / 2,
          side,
          side,
          0,
          0,
          160,
          160,
        );
      img.close();
      data.photo = canvas.toDataURL("image/jpeg", 0.85);
    }
    await api("profile", data);
    el("profileForm").reset();
    await refresh();
  } catch (e) {
    report(e);
  }
};
el("query").oninput = render;
el("category").onchange = el("assignment").onchange = render;
el("clearSearch").onclick = () => {
  el("query").value = el("category").value = el("assignment").value = "";
  render();
  el("query").focus();
};
el("reload").onclick = () => refresh().catch(report);
el("exit").onclick = async () => {
  try {
    await api("logout", {});
  } finally {
    leave();
  }
};
async function start() {
  const pair = new URLSearchParams(location.hash.slice(1)).get("vinculo");
  if (pair) {
    history.replaceState(null, "", location.pathname);
    await connect(await api("exchange", { code: pair }));
  } else if (localStorage.getItem(key)) {
    session = JSON.parse(localStorage.getItem(key));
    await refresh();
  }
}
start().catch(report);
setInterval(() => {
  if (session) api("site/ping").catch(report);
}, 5000);
