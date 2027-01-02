const el = (id) => document.getElementById(id);
const key = "consignacoes.session";
let session,
  profile,
  docs = [],
  marks = [];
let markRevision = null, markEpoch = 0;
function paintMarks() {
  const mine = new Set(marks.filter(m=>m.mine).map(m=>m.client));
  for (const d of docs) d.mine = mine.has(d.client);
  for (const c of flowClients.values()) c.assigned=mine.has(c.client);
  const client = docs.find(d=>d.id===selectedDocument)?.client;
  if (client) {
    el("card").querySelector(".assignment-strip")?.replaceWith(assignmentStrip(client));
    for(const b of el("card").querySelectorAll("[data-sign]")) {
      if(marks.some(m=>m.client===client && m.role===b.dataset.sign && m.mine)){
        b.textContent=b.dataset.done;
        b.disabled=true;
      }
    }
    drawCaseState(client);
  }
  if(activeView==="wikiView")render();
  if(activeView==="clientsView")drawDirectory();
  if(activeView==="documentsView" && window.renderOverview)renderDashboard();
}
function signButton(d,role,label) {
  const b=node("button",label);
  b.type="button";
  b.dataset.sign=role;
  b.dataset.done=role==="vendedor"?"Assinado como Atendente":"Assinado como Operacional";
  if(marks.some(m=>m.client===d.client && m.role===role && m.mine)){
    b.disabled=true;
    b.textContent=b.dataset.done;
  }
  b.onclick=async()=>{
    b.disabled=true;
    b.textContent="Assinando…";
    try {
      const result=await api("docs/"+d.id+"/sign",{role});
      const rows=result.marks || (await api("marks")).filter(m=>m.client===d.client);
      ++markEpoch;
      marks=marks.filter(m=>m.client!==d.client).concat(rows);
      paintMarks();
    } catch(e){
      b.disabled=false;
      b.textContent=label;
      report(e);
    }
  };
  return b;
}
let selectedDocument = null;
let cardRequest = 0;
let refreshRequest = 0;
let overviewCategory = "";
const roleName = {
  dono: "Dono",
  vendedor: "Atendente",
  digitador: "Operacional",
};
function leave(message = "") {
  closePanel();
  window.dispatchEvent(new Event("workspace-logout"));
  // Uma aba antiga não pode apagar a sessão mais nova aberta pelo Lightweight.
  if (session?.token === JSON.parse(localStorage.getItem(key) || "null")?.token)
    localStorage.removeItem(key);
  session = null;
  el("desk").hidden = el("exit").hidden = true;
  el("entry").hidden = false;
  ++refreshRequest;
  library=null;
  ++markEpoch;
  resetCard();
  overviewCategory = "";
  window.clearPortalComponent?.(el("overviewArea"));
  docs = [];
  el("query").value = el("category").value = el("assignment").value = "";
  marks = [];
  profile = null;
  el("pendingDocs").replaceChildren();
  el("dateAlerts").replaceChildren();
  for (const id of ["card", "docs", "activityReport", "employees"])
    el(id).replaceChildren();
  el("entryStatus").append(el("status"));
  el("status").textContent = message;
  el("login").elements.login.focus();
}
window.addEventListener("storage", (event) => {
  if (event.key !== key || !session) return;
  if (!event.newValue) leave();
  else if (JSON.parse(event.newValue).token !== session.token) location.reload();
});
function report(e) {
  panelNotice(e.message);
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
    panelNotice("");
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
  '<label>Perfil<select name="role"><option value="vendedor">Atendente</option><option value="digitador">Operacional</option></select></label><button>Criar conta</button>',
);
form("users", async (data) => {
  await api("users", data);
  closePanel();
  el("status").textContent = "Conta criada.";
  await refresh();
});
function button(label, action) {
  const b = document.createElement("button");
  b.textContent = label;
  b.type = "button";
  b.onclick = async () => {
    b.disabled = true;
    try {
      await action();
    } catch (error) {
      report(error);
    } finally {
      b.disabled = false;
    }
  };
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
function renderDashboard() {
  window.renderOverview(el("overviewArea"), {
    docs,
    marks,
    storage: profile?.storage,
    category: overviewCategory,
    onCategory(value) {
      overviewCategory = value;
      renderDashboard();
    },
    onOpen(doc) {
      scopedClient = ""; el("stageFilter").value = "";
      el("query").value = el("assignment").value = "";
      el("category").value = overviewCategory;
      render();
      navigateWorkspace("wikiView");
      openCard(doc).catch(report);
    },
  });
}
function resetCard() {
  ++cardRequest;
  selectedDocument = null;
  el("card").replaceChildren();
  el("card").hidden = true;
  el("wikiEmpty").hidden = false;
  el("wikiEmpty").querySelector("h2").textContent = "Selecione um cliente";
  el("wikiEmpty").querySelector("p").textContent =
    "Abra um documento na biblioteca para ver a ficha e os contratos do cliente.";
  for (const item of el("docs").querySelectorAll("[aria-current]"))
    item.removeAttribute("aria-current");
}
function renderFilterChips() {
  for (const [selectId, rootId] of [
    ["category", "categoryFilters"],
    ["assignment", "assignmentFilters"],
  ]) {
    const select = el(selectId),
      root = el(rootId);
    const active = root.contains(document.activeElement);
    root.replaceChildren(
      ...Array.from(select.options, (option) => {
        const chip = node("button", option.textContent);
        chip.type = "button";
        chip.setAttribute(
          "aria-pressed",
          String(select.value === option.value),
        );
        chip.onclick = () => {
          select.value = option.value;
          render();
        };
        return chip;
      }),
    );
    if (active) root.querySelector('[aria-pressed="true"]')?.focus();
  }
}
function render() {
  renderFilterChips();
  const visible = new Set();
  const words = norm(el("query").value).trim().split(/\s+/);
  const stageFilter = el("stageFilter").value;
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
      (scopedClient && d.client !== scopedClient) ||
      (stageFilter && stageKey(d.client) !== stageFilter) ||
      (categoryFilter && category !== categoryFilter) ||
      (missingRole && signatures.some((m) => m.role === missingRole))
    )
      continue;
    const terms = norm(
      [
        d.data.nome,
        d.label,
        d.data.tipo,
        category,
        d.issued,
        d.data.folha,
        ...Object.values(d.data.identificação || {}),
        ...(d.data.itens || []).flatMap(Object.values),
        ...signatures.map((mark) => mark.name),
      ].join(" "),
    );
    if (
      !words.every(
        (w) =>
          terms.includes(w) ||
          (/^[0-9]+$/.test(w) && terms.replace(/[-./]/g, "").includes(w)),
      )
    )
      continue;
    shown++;
    visible.add(d.id);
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
    const choice = button(category, () => openCard(d));
    choice.dataset.doc = d.id;
    choice.setAttribute(
      "aria-label",
      [d.data.nome || d.label, category, d.data.folha || d.issued]
        .filter(Boolean)
        .join(" · "),
    );
    if (selectedDocument === d.id) choice.setAttribute("aria-current", "true");
    info.append(
      choice,
      node(
        "small",
        [d.data.folha || d.issued?.split("-").reverse().join("/")]
          .filter(Boolean)
          .join(" · "),
      ),
    );
    group.append(info);
  }
  if (selectedDocument && !visible.has(selectedDocument)) resetCard();
  if (!shown)
    el("docs").append(
      node(
        "li",
        docs.length
          ? "Nenhum resultado para esta busca."
          : "Com sua conta conectada ao Leitor Vermittler, abra um extrato ou contracheque e envie o documento para sua carteira.",
        "empty-note",
      ),
    );
  el("clearSearch").disabled = !(
    el("query").value ||
    categoryFilter || stageFilter || scopedClient ||
    missingRole
  );
  el("matches").textContent =
    profiles.size +
    (profiles.size === 1 ? " cliente" : " clientes") +
    " · " +
    shown +
    (shown === 1 ? " documento encontrado" : " documentos encontrados");
}
function displayValue(label, value, currency = false) {
  if (value == null || value === "") return "Não informado";
  if (label === "CPF")
    return String(value).replace(
      /^(\d{3})(\d{3})(\d{3})(\d{2})$/,
      "$1.$2.$3-$4",
    );
  if (currency) {
    if (typeof value === "number") return money(value);
    const text = String(value)
      .replace(/^R\$\s*/, "")
      .replace("−", "-")
      .trim();
    if (/^-?[\d.]+(?:,\d+)?$/.test(text))
      return money(Number(text.replaceAll(".", "").replace(",", ".")));
  }
  return String(value);
}
function fields(parent, title, values, currency = false) {
  if (!Object.keys(values || {}).length) return;
  const box = node("section", null, "sheet");
  box.append(node("h3", title));
  const grid = node("dl", null, "grid");
  for (const [k, v] of Object.entries(values || {})) {
    const item = node("div");
    item.append(node("dt", k), node("dd", displayValue(k, v, currency)));
    grid.append(item);
  }
  box.append(grid);
  parent.append(box);
}
async function openCard(d) {
  const path = "docs/" + d.id + "/";
  resetCard();
  el("wikiEmpty").hidden=true;
  el("card").hidden=false;
  const request = cardRequest;
  selectedDocument = d.id;
  for (const item of el("docs").querySelectorAll("[data-doc]")) {
    if (item.dataset.doc === d.id) item.setAttribute("aria-current", "true");
  }
  el("wikiEmpty").querySelector("h2").textContent = "Carregando ficha…";
  el("wikiEmpty").querySelector("p").textContent = "";
  let pdf;
  try {
    [,pdf]=await withSkeleton(el("card"),Promise.all([api(path + "open", {}),import("/portal/pdf.js"),loadConsultation()]));
  } catch (error) {
    if (request !== cardRequest) return;
    resetCard();
    throw error;
  }
  if (request !== cardRequest) return;
  const previousOpener = d.opened;
  d.opened = profile.name;
  const card = node("div"),
    data = d.data;
  el("card").replaceChildren(card);
  el("card").hidden = false;
  el("wikiEmpty").hidden = true;

  card.replaceChildren(
    node(
      "small",
      [d.category, data.folha || d.issued?.split("-").reverse().join("/")]
        .filter(Boolean)
        .join(" · "),
      "sheet-type",
    ),
    node("h2", data.nome || d.label),
  );
  if (previousOpener) card.append(node("small","Última abertura por " + previousOpener,"opened-by"));
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
  if (matchMedia("(max-width: 760px)").matches)
    card.scrollIntoView({ block: "start" });
  const actions = node("div", null, "doc-actions");
  const controls = node("div", null, "actions");
  const caseState = node("div");
  caseState.id = "caseState";
  card.append(assignmentStrip(d.client), caseState, actions);
  drawCaseState(d.client);
  const external=node("div", null, "doc-lookup");
  const stage = node("small");
  stage.setAttribute("role", "status");
  const identity = data.identificação || {};
  const ordered = {};
  for (const key of ["CPF", "Matrícula", "Ponto", "Órgão"])
    if (key in identity) ordered[key] = identity[key];
  Object.assign(ordered, identity);
  if (data.nascimento) ordered.Nascimento = data.nascimento;
  if (data.idade != null) ordered.Idade = data.idade;
  fields(
    card,
    "Identificação",
    Object.keys(ordered).length ? ordered : { Documento: d.label },
  );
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
          node("strong", displayValue(key, data.valores?.[key], true)),
        );
        metrics.append(metric);
      }
      card.append(metrics);
    } else if (data.campo) {
      const featured = node("section", null, "wiki-margin");
      featured.append(
        node("small", "MARGEM DISPONÍVEL"),
        node("span", data.campo),
        node("strong", displayValue(data.campo, data.margem, true)),
      );
      card.append(featured);
    }
    fields(
      card,
      data.categoria === "Contracheque"
        ? "Valores do contracheque"
        : "Margens e valores",
      data.valores,
      true,
    );
  }
  const contracts = node("button", null, "secondary open-contracts");
  contracts.type = "button";
  actions.append(contracts);
  card.append(external);
  let items, viewer;
  function combine(result) {
    items = portfolioContracts(data, result);
    contracts.textContent = "Contratos e rubricas (" + items.length + ")";
    if (viewer?.isConnected) viewer.updateRows(items);
  }
  combine(null);
  contracts.onclick = () => {
    viewer = contractsPanel(items);
    openPanel("Contratos e rubricas", viewer, contracts);
  };
  lookupPanel(external,{doc:d.id},false,combine);
  if (session.role !== "dono" && profile.permissions?.manage !== false) {
    controls.append(
      signButton(d,session.role,"Assinar atendimento"),
      button("Concluir meu atendimento", async () => {
        await api(path + "complete", {});
        stage.textContent = "Atendimento concluído.";
      })
    );
    card.append(controls, stage);
  } else if (session.role === "dono") {
    actions.append(historyButton(path));
    for (const [role,label] of [["vendedor","Atendente"],["digitador","Operacional"]]) {
      actions.append(signButton(d,role,"Assinar como "+label));
    }
  }
  actions.prepend(...pdf.pdfActions(d, path));
  if (d.bytes) actions.append(node("small", "Registrado · " + Math.ceil(d.bytes / 1024) + " KB"));
  el("card").scrollTop = 0;
}
const scripts=new Map();
function loadScript(src){
  if(!scripts.has(src)){
    const script=document.createElement("script");
    script.src=src;
    script.async=false;
    scripts.set(src,new Promise((resolve,reject)=>{
      script.onload=resolve;
      script.onerror=()=>{scripts.delete(src);script.remove();reject(Error("Não foi possível carregar a consulta. Atualize a página."));};
    }));
    document.head.append(script);
  }
  return scripts.get(src);
}
function loadConsultation(){
  return Promise.all(["/portal/bancos.js","/portal/documents.js","/portal/busca.js","/portal/consultas.js"].map(loadScript)).then(loads=>loadBankLogos().then(()=>loads));
}
let library=null;
const usesLibrary=view=>["documentsView","clientsView","wikiView"].includes(view);
function loadLibrary(){
  if(library)return library;
  const pending=Promise.all([api("docs"),api("marks"),api("site/ping")]).then(([records,assigned,ping])=>{
    if(library!==pending)return;
    docs = records.map(({ sheet, ...record }) => {
      let data = {};
      try {
        data = (typeof sheet === "string" ? JSON.parse(sheet) : sheet) || {};
      } catch {
        /* Older PDFs can lack a readable sheet. */
      }
      return { ...record, data, category: categoryOf(data) };
    });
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
    if (!categories.includes(overviewCategory)) overviewCategory = "";
    marks = assigned;
    markRevision=ping.revision;
    ++markEpoch;
  }).catch(error=>{if(library===pending)library=null;throw error;});
  library=pending;
  return pending;
}
function settings(me){
  renderPortability(me.portability);
  el("avatar").hidden = !me.photo;
  if (me.photo) el("avatar").src = me.photo;
  el("profileForm").elements.name.value = me.name;
  el("profileForm").elements.login.value = me.email;
  el("storagePolicy").hidden = !me.storage;
  if (me.storage) {
    el("redundancy").checked = me.storage.redundancy;
    showRetention(me.storage);
    el("keepLatest").checked = !!me.storage.keepLatest;
    el("storageResult").textContent = "";
    const mb = n => (n/1e6).toLocaleString("pt-BR",{maximumFractionDigits:2});
    el("storageUsage").textContent = mb(me.storage.used)+" de "+mb(me.storage.quotaBytes)+" MB";
  }
}
async function refresh(){
  const request=++refreshRequest;
  library=null;
  ++markEpoch;
  const view=routeFromLocation();
  if(view==="lookupView"){
    const [saved]=await Promise.all([api("lookups/last"),loadConsultation()]);
    if(request!==refreshRequest)return;
    profile={lookupOnly:true,permissions:saved.permissions};
    el("boot").hidden=el("entry").hidden=true;
    el("desk").hidden=false;
    showWorkspace(view,saved);
    return;
  }
  // A visão geral usa os três recursos. Outras telas só carregam o que exibem.
  const identity=api("me?view="+view);
  const me=view==="documentsView"
    ? (await Promise.all([identity,loadLibrary(),import("/charts.bundle.js")]))[0]
    : await identity;
  if(request!==refreshRequest)return;
  profile=me;
  session.role=me.role;
  el("accountName").textContent = me.name;
  el("profile").textContent = roleName[me.role] || me.role;
  el("team").hidden = me.role !== "dono";
  el("boot").hidden = true;
  el("desk").hidden = el("exit").hidden = false;
  el("entry").hidden = true;
  el("desk").after(el("status"));
  el("employeeTab").hidden = me.role !== "dono";
  el("tenantName").textContent = me.company?.name || me.name;
  await updateWorkspace(me,view);
}
async function connect(data) {
  session = data;
  localStorage.setItem(key, JSON.stringify(data));
  await refresh();
}
el("entryStatus").append(el("status"));
form("login", async (data) => connect(await api("login", data)));
function showRetention(s) {
  showPending(s.pending).catch(report);
  el("retentionSummary").textContent = s.removed+" duplicatas removidas · "+s.saved.toLocaleString("pt-BR")+" bytes economizados · "+s.pending+" exclusões pendentes. Prazo mínimo de "+s.days+" dias.";
}
el("redundancy").onchange = async ({target})=>{
  const redundancy=target.checked;
  if (!redundancy && !confirm("Desativar a verificação não é recomendado. Cópias repetidas ocuparão espaço e podem esgotar a cota da empresa. Os agendamentos por redundância serão cancelados. Desativar mesmo assim?")) {
    target.checked=true;
    return;
  }
  target.disabled=true;
  try {
    const result=await api("storage-policy",{redundancy});
    showRetention(result);
    el("storageResult").textContent=redundancy?"Verificação ativada para documentos novos e existentes.":"Verificação desativada. A regra de documentos antigos é independente.";
  } catch(e) {target.checked=!redundancy; report(e);}
  finally {target.disabled=false;}
};
el("keepLatest").onchange = async (event) => {
  const input = event.target, keepLatest = input.checked, current = profile;
  if (keepLatest && !confirm("Ativar exclusão permanente de documentos antigos da empresa? A regra inclui os documentos já enviados e apenas a emissão mais recente de cada tipo por CPF e matrícula será mantida.")) {
    input.checked = false;
    return;
  }
  input.disabled = true;
  try {
    const result = await api("storage-policy",{keepLatest});
    if (current === profile) {
      current.storage.keepLatest = result.keepLatest;
      input.checked = result.keepLatest;
      showRetention(result);
      el("storageResult").textContent = result.keepLatest ? "Exclusão de versões antigas ativada." : "Versões diferentes serão mantidas.";
    }
  } catch (e) {
    if (current === profile) {
      input.checked = !!current.storage.keepLatest;
      el("storageResult").textContent = e.message;
    }
  } finally { input.disabled = false; }
};
el("profileForm").onsubmit = async (e) => {
  e.preventDefault();
  const submit = e.target.querySelector("button");
  if (submit.disabled) return;
  submit.disabled = true;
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
    el("status").textContent = "Perfil atualizado.";
  } catch (e) {
    report(e);
  } finally {
    submit.disabled = false;
  }
};
el("backToResults").onclick = () => {
  const choice = Array.from(el("docs").querySelectorAll("[data-doc]")).find(
    (item) => item.dataset.doc === selectedDocument,
  );
  resetCard();
  (choice || el("query")).focus();
};
el("openWiki").onclick = () => navigateWorkspace("clientsView");
el("query").oninput = render;
el("category").onchange = el("assignment").onchange = render;
el("clearSearch").onclick = () => {
  scopedClient = ""; el("stageFilter").value = "";
  el("query").value = el("category").value = el("assignment").value = "";
  render();
  el("query").focus();
};
el("reload").onclick = async () => {
  el("reload").disabled = true;
  try {
    await refresh();
    const selected = docs.find((d) => d.id === selectedDocument);
    if (selected && activeView === "wikiView") await openCard(selected);
    el("status").textContent = "Dados atualizados.";
  } catch (error) {
    report(error);
  } finally {
    el("reload").disabled = false;
  }
};
el("exit").onclick = async () => {
  let message = "";
  try {
    await api("logout", {});
  } catch (error) {
    message = error.message;
  } finally {
    leave(message);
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
document.addEventListener("DOMContentLoaded",()=>start().catch(report).finally(() => {
  el("boot").hidden = true;
  if (el("desk").hidden) el("entry").hidden = false;
}));
setInterval(() => {
  if (session && profile && !document.hidden && (usesLibrary(activeView)||activeView==="activityView")) api("site/ping").then(async({revision})=>{
    if (revision==null || revision===markRevision || !profile) return;
    const epoch=markEpoch;
    const rows=await api("marks");
    if(epoch!==markEpoch) return;
    markRevision=revision;
    marks=rows;
    paintMarks();
    if(activeView==="activityView") await loadView();
  }).catch(report);
}, 5000);

function drawDates(){
  const area=el("dateAlerts");
  area.replaceChildren();
  area.hidden=!profile.storage?.pending;
  if (profile.storage?.pending) area.append(button("Revisar exclusões pendentes ("+profile.storage.pending+")",()=>navigateWorkspace("profileView")));
  if (profile.storage?.pending && profile.storage.nextDue)
    area.append(node("span","Próxima exclusão a partir de "+new Date(profile.storage.nextDue).toLocaleString("pt-BR")));
}
let queueRevision=0;
async function showPending(count) {
  const rev=++queueRevision, area=el("pendingDocs");
  if(profile?.storage) {profile.storage.pending=count;profile.storage.nextDue=null;drawDates();}
  area.replaceChildren();
  if(!count) return;
  const rows=await withSkeleton(area,api("retention"));
  if(rev!==queueRevision) return;
  profile.storage.nextDue=rows[0]?.due;
  drawDates();
  for(const row of rows){
    const item=node("article"), when=node("p"), actions=node("div","","doc-actions");
    when.dataset.due=row.due;
    item.append(node("strong",row.label),node("p",row.kind+" · "+(row.reason==="duplicate"?"Duplicata confirmada":"Versão mais antiga")),when,actions);
    actions.append(button("Comparar PDFs",()=>comparePair(row)),button("Cancelar exclusão",async()=>{
      if (!confirm("Manter este PDF e protegê-lo de futuras exclusões automáticas?")) return;
      const result=await api("retention/cancel",{doc:row.doc,replacement:row.replacement});
      showRetention(result);
      el("storageResult").textContent="Exclusão cancelada. O documento está protegido.";
    }));
    area.append(item);
  }
  updateDeadlines();
}
function updateDeadlines(){
  for(const line of document.querySelectorAll("#pendingDocs [data-due]")){
    const due=Number(line.dataset.due), mins=Math.ceil((due-Date.now())/60000);
    line.textContent="Exclusão a partir de "+new Date(due).toLocaleString("pt-BR")+" · "+(mins<=0?"Aguardando processamento":Math.floor(mins/1440)+" d "+Math.floor(mins%1440/60)+" h "+mins%60+" min restantes");
  }
}
setInterval(updateDeadlines,30000);
async function comparePair(row){
  const [{pdfActions}]=await Promise.all([import("/portal/pdf.js"),loadLibrary()]);
  const pair=node("div","","compare-pair");
  const dialog=openPanel("Comparar documentos",pair);
  for(const [id,label] of [[row.doc,"Marcado para exclusão"],[row.replacement,"Versão de referência"]]){
    const doc=docs.find(d=>d.id===id);
    const panel=node("section");
    pair.append(panel);
    panel.append(node("strong",label+" · "+(doc?.issued?.split("-").reverse().join("/")||"Sem data")));
    if(doc) pdfActions(doc,"docs/"+id+"/",{dialog,panel});
    else panel.append(node("p","Atualize o painel para carregar este PDF."));
  }
}
