let activeView = "documentsView",
  viewRequest = 0,
  logoUrl = "",
  logoTenant = "";
const routes = {
  documentsView: "visao-geral",
  wikiView: "documentos",
  lookupView: "consulta-clientes",
  clientsView: "carteira",
  activityView: "atividade",
  employeesView: "funcionarios",
  profileView: "perfil",
};
const navButtons = Array.from(
  el("workspaceNav").querySelectorAll("[data-view]"),
);
function showWorkspace(view,saved) {
  closePanel();
  if (activeView === "wikiView" && view !== activeView && el("card").hidden)
    resetCard();
  activeView = view;
  window.applyAppearance(view === "lookupView");
  if (view === "lookupView") {
    const cpf = sessionStorage.getItem("pendingLookup");
    sessionStorage.removeItem("pendingLookup");
    if (cpf && /^\d{11}$/.test(cpf)) {
      el("lookupType").value = "cpf";
      configureSearch();
      el("lookupCpf").value = cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
      lookupPanel(el("lookupOutput"), {cpf});
    } else if (!el("lookupOutput").childElementCount) restoreLastLookup(saved);
  }
  ++viewRequest;
  for (const button of navButtons) {
    const selected = button.dataset.view === view;
    button.setAttribute("aria-current", selected ? "page" : "false");
    el(button.dataset.view).hidden = !selected;
    if (selected) {
      el("currentSection").textContent = button.textContent.trim();
      document.title = button.textContent.trim() + " · Vermittler";
    }
  }
  el("status").textContent = "";
}
function routeFromLocation() {
  if(location.hash==="#consulta-siape"||(!location.hash&&location.pathname==="/consulta/"))return "lookupView";
  const view = Object.keys(routes).find(
    (id) => "#" + routes[id] === location.hash,
  );
  return !view || (view === "employeesView" && profile && profile.role !== "dono")
    ? "documentsView"
    : view;
}
function openLookupTab(cpf) {
  const tab = window.open("about:blank", "_blank");
  if (!tab) {
    el("status").textContent = "Permita abrir uma nova aba para consultar clientes.";
    return;
  }
  tab.opener = null;
  if (cpf) tab.sessionStorage.setItem("pendingLookup", String(cpf).replace(/\D/g, ""));
  tab.location.replace("/consulta/");
}
function navigateWorkspace(view) {
  if (view === "lookupView" && profile) return openLookupTab();
  if (!profile) return;
  if(view==="profileView" && view===activeView)return;
  if(profile.lookupOnly){location.assign("/#"+routes[view]);return;}
  const url=view==="lookupView"?"/consulta/":"/#"+routes[view];
  if(location.pathname+location.hash!==url)history.pushState(null,"",url);
  window.scrollTo(0,0);
  showWorkspace(view);
  loadView().catch(report);
}
for (const button of navButtons)
  button.onclick = () => navigateWorkspace(button.dataset.view);
el("backDesk").onclick=()=>navigateWorkspace("documentsView");
window.addEventListener("popstate", () => {
  if (profile) {
    if(routeFromLocation()==="lookupView" || profile.lookupOnly){location.reload();return;}
    showWorkspace(routeFromLocation());
    loadView().catch(report);
  }
});
window.addEventListener("workspace-logout", () => {
  ++viewRequest;
  window.clearPortalComponent?.(el("activityReport"));
  if (logoUrl) URL.revokeObjectURL(logoUrl);
  logoUrl = logoTenant = "";
  el("tenantLogo").hidden = true;
  el("tenantLogo").removeAttribute("src");
  scopedClient = "";
  workflowData = null;
  flowClients.clear();
  staff = [];
  el("stageFilter").replaceChildren(new Option("Todos os estados", ""));
  for (const id of ["staffQuery","staffRole","clientQuery","clientAssignment","clientAgent"]) el(id).value = "";
  el("clientDirectory").replaceChildren();
  el("users").reset();
  el("employeeUrl").value = "";
  el("inviteOutput").hidden = true;
  el("profileForm").reset();
  renderPortability(null);
  if (location.pathname==="/consulta/"||Object.values(routes).includes(location.hash.slice(1)))history.replaceState(null,"","/");
  showWorkspace("documentsView");
  document.title = "Atendimento · Vermittler";
});
el("workflowCategory").onchange = () => loadView().catch(report);
async function updateWorkspace(me,initialView) {
  const categories = el("workflowCategory"),
    selected = categories.value;
  categories.replaceChildren(
    ...me.categories.map((c) => new Option(c.label, c.id)),
  );
  if (me.categories.some((c) => c.id === selected)) categories.value = selected;

  el("workflowPicker").hidden = me.categories.length <= 1;
  el("singleWorkflow").hidden = me.categories.length !== 1;
  el("singleWorkflow").textContent = me.categories[0]?.label || "";
  const view = routeFromLocation();
  if (view !== activeView || !navButtons.some(b=>b.getAttribute("aria-current")==="page")) showWorkspace(view);
  loadLogo(me);
  await loadView(view===initialView?me:null);
}
async function loadLogo(me) {
  if (me.company?.hasLogo && logoTenant !== me.email) {
    const started = session;
    try {
      const blob = await api("company/logo", null, true);
      if (started === session) {
        if (logoUrl) URL.revokeObjectURL(logoUrl);
        el("tenantLogo").src = logoUrl = URL.createObjectURL(blob);
        el("tenantLogo").hidden = false;
        logoTenant = me.email;
      }
    } catch {
      /* The document workspace stays available during a storage outage. */
    }
  }
}
function permission(label, checked) {
  const field = node("label", label),
    input = node("input");
  input.type = "checkbox";
  input.checked = !!checked;
  field.prepend(input);
  return { field, input };
}
form("employeeInvite", async (data) => {
  const result = await api("employees/invite", data);
  el("employeeUrl").value = result.url;
  el("inviteOutput").hidden = false;
});
el("copyEmployee").onclick = async () => {
  try {
    await navigator.clipboard.writeText(el("employeeUrl").value);
    panelNotice("Convite copiado.");
  } catch {
    el("employeeUrl").select();
    panelNotice("Copie o link selecionado.");
  }
};
let workflowData = null;
let flowClients = new Map();
let scopedClient = "";
let staff = [];
const stageKey = clientId => flowClients.has(clientId) ? flowClients.get(clientId).stage || "none" : "outside";

function drawDirectory() {
  const map = new Map();
  for (const doc of docs) {
    if (profile?.role==="vendedor" && !doc.mine) continue;
    if (!map.has(doc.client)) map.set(doc.client, []);
    map.get(doc.client).push(doc);
  }
  const table = dataTable(["Cliente", "Documentos", "Atendente", "Operacional"], "Carteira de clientes");
  const query = norm(el("clientQuery").value.trim());
  const role = el("clientAssignment").value;
  const groups = [...map.values()].sort((a,b) => (a[0].data.nome || a[0].label).localeCompare(b[0].data.nome || b[0].label,"pt-BR"));
  const responsible = new Map();
  for (const mark of marks) {
    if (!responsible.has(mark.client)) responsible.set(mark.client,[]);
    responsible.get(mark.client).push(mark);
  }
  const picker = el("clientAgent"), current = picker.value;
  const agents = new Map();
  for (const mark of marks) {
    if (map.has(mark.client) && mark.role === "vendedor")
      agents.set(String(mark.uid || mark.name), mark.name);
  }
  const labels = new Map(), options = [new Option("Todos os atendentes", "")];
  for (const [id, name] of [...agents].sort((a,b)=>a[1].localeCompare(b[1],"pt-BR") || a[0].localeCompare(b[0]))) {
    const n = (labels.get(name)||0)+1;
    labels.set(name,n);
    options.push(new Option(n===1 ? name : name+" ("+n+")",id));
  }
  picker.replaceChildren(...options);
  picker.value = agents.has(current) ? current : "";
  for (const records of groups) {
    const doc = records[0], name = doc.data.nome || doc.label, assigned = responsible.get(doc.client) || [];
    const identity = doc.data.identificação || {};
    const terms = norm([name, ...records.flatMap(r => Object.values(r.data.identificação || {})), ...assigned.map(m=>m.name)].join(" "));
    if (picker.value && !assigned.some(m=>m.role==="vendedor" && String(m.uid || m.name)===picker.value)) continue;
    if (role && assigned.some(m=>m.role === role)) continue;
    if (query && !terms.includes(query) && !(/^\d+$/.test(query) && terms.replace(/[.\-/]/g,"").includes(query))) continue;
    const row = table.tBodies[0].insertRow(), account = row.insertCell();
    const open = node("button", name,"text-action");
    open.onclick = () => {
      resetCard();
      scopedClient = doc.client;
      el("query").value = el("assignment").value = el("category").value = el("stageFilter").value = "";
      render();
      navigateWorkspace("wikiView");
      openCard(doc).catch(report);
    };
    account.append(open);
    if (identity.CPF) account.append(node("small",displayValue("CPF",identity.CPF)));
    row.insertCell().textContent = records.length;
    for (const r of ["vendedor","digitador"]) row.insertCell().textContent = assigned.filter(m=>m.role === r).map(m=>m.name).join(", ") || "Sem atribuição";
    labelDirectoryRow(row);
  }
  const count = table.tBodies[0].rows.length;
  el("clientCount").textContent = count + (count === 1 ? " cliente" : " clientes");
  el("clientDirectory").replaceChildren(count ? table : node("p",docs.length ? "Nenhum cliente corresponde aos filtros." : "A carteira ainda está vazia.","empty-note"));
}
el("clientQuery").oninput = el("clientAssignment").onchange = el("clientAgent").onchange = drawDirectory;
el("stageFilter").onchange = render;
function drawCaseState(id) {
  const box = el("caseState");
  if (!box) return;
  box.replaceChildren();
  const client = flowClients.get(id);
  if (!client || !workflowData) return;
  const allowed = profile.role === "dono" || (client.assigned && profile.permissions.manage);
  const current = workflowData.stages.find(s=>s.id === client.stage);
  box.append(node("span","Estado do cliente", "filter-title"),node("strong",current?.label || "Sem estado","stage-badge"));
  if (!allowed) return;
  const edit = node("button","Alterar estado","text-action");
  edit.onclick = () => {
    const category = workflowData.category;
    const options = workflowData.stages.filter(s=> profile.role === "dono" || s.role === profile.role);
    const form = node("form"), label = node("label","Novo estado"), select = node("select");
    select.required = true;
    select.append(new Option("Selecione um estado",""),...options.map(s=>new Option(s.label,s.id)));
    if(options.some(s=>s.id===client.stage)) select.value=client.stage;
    label.append(select); const save = node("button","Salvar estado"); form.append(label,save);
    const dialog = openPanel("Estado de " + client.name,form,edit);
    form.onsubmit = async event => {
      event.preventDefault();
      if (save.disabled) return;
      save.disabled = true;
      try {
        await api("workflow/stage",{category,client:id,stage:select.value,version:client.version});
        if (dialog.open) closePanel();
        await loadView();
        panelNotice("Estado atualizado.");
      } catch (error) {
        if (dialog.open) closePanel();
        await loadView().catch(report);
        report(error);
      } finally {save.disabled = false;}
    };
  };
  box.append(edit);
}
function editPermissions(person, trigger) {
  const form = node("form"), upload = permission("Enviar PDFs e fichas",person.upload), manage = permission("Assinar, alterar estados e concluir atendimentos",person.manage);
  const save = node("button","Salvar permissões");
  form.append(node("p",person.login + " · " + roleName[person.role]), upload.field,manage.field,save);
  const dialog = openPanel("Permissões de " + person.name,form,trigger);
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    try {
      await api("employees/permissions",{id:person.id,upload:upload.input.checked,manage:manage.input.checked});
      if(dialog.open) closePanel();
      await loadView();
      panelNotice("Permissões atualizadas.");
    } catch(error) { report(error); } finally {save.disabled=false;}
  };
}
// Os mesmos títulos identificam os campos nos cartões de telas estreitas.
function labelDirectoryRow(row) {
  const headers = row.closest("table").tHead.rows[0].cells;
  for (const cell of row.cells) cell.dataset.label = headers[cell.cellIndex].textContent;
}
function drawStaff() {
  const role = el("staffRole").value, query = norm(el("staffQuery").value.trim());
  const rows = staff.filter(p => (!role || p.role === role) && norm(p.name + " " + p.login).includes(query));
  const table = dataTable(["Funcionário","Perfil","Permissões","Gerenciar"],"Funcionários da empresa");
  for (const person of rows) {
    const row = table.tBodies[0].insertRow(), name = row.insertCell();
    name.append(node("strong",person.name),node("small",person.login));
    row.insertCell().textContent = roleName[person.role];
    const perms = row.insertCell();
    for (const [key,title] of [["upload","Envio"],["manage","Atendimento"]]) {
      if (person[key]) perms.append(node("span",title,"permission-tag"));
    }
    if (!perms.childNodes.length) perms.textContent = "Somente consulta";
    const edit = node("button","Editar","secondary");
    edit.setAttribute("aria-label","Editar permissões de " + person.name);
    edit.onclick = () => editPermissions(person,edit);
    row.insertCell().append(edit);
    labelDirectoryRow(row);
  }
  const seats = profile.company?.seats, full = Number.isInteger(seats) && seats !== -1 && staff.length >= seats;
  el("seatCount").textContent = seats === -1 ? staff.length + " · Sem limite de vagas" : staff.length + " de " + seats + " vagas ocupadas";
  for (const id of ["team","inviteEmployee"]) {el(id).disabled=full;el(id).title=full ? "Limite de funcionários atingido" : "";}
  el("staffCount").textContent = rows.length + (rows.length===1 ? " funcionário" : " funcionários");
  el("employees").replaceChildren(rows.length ? table : node("p",staff.length ? "Nenhum funcionário corresponde aos filtros." : "A equipe ainda não tem funcionários.","empty-note"));
}
el("staffQuery").oninput = el("staffRole").onchange = drawStaff;

async function loadView(initial=null) {
  const request = ++viewRequest, view=activeView;
  if(view==="lookupView")return;
  if(view==="profileView"){
    el("storagePolicy").hidden=true;
    el("profileForm").hidden=true;
    renderPortability(null);
    const me=initial||await withSkeleton(el("profileLoading"), api("me?view=profileView"),
      profile.role==="dono"?"profileOwner":"profile");
    if(request!==viewRequest)return;
    profile=me;
    settings(me);
    el("profileForm").hidden=false;
    return;
  }
  if(view==="documentsView"){
    const [me]=await withSkeleton(el("overviewArea"),Promise.all([
      initial||api("me?view=documentsView"),loadLibrary(),import("/charts.bundle.js")
    ]));
    if(request!==viewRequest)return;
    profile=me;
    renderDashboard();
    drawDates();
    return;
  }
  if(view==="clientsView"){
    await withSkeleton(el("clientDirectory"),loadLibrary());
    if(request===viewRequest)drawDirectory();
    return;
  }
  if (activeView === "employeesView") {
    const result = await withSkeleton(el("employees"),api("employees"));
    if(request === viewRequest) {staff=result;drawStaff();}
    return;
  }
  if (!["wikiView","activityView"].includes(activeView)) return;
  const section = activeView, category = el("workflowCategory").value;
  if (section === "activityView") {
    const report = el("activityReport");
    report.setAttribute("aria-busy","true");
    const reuse = report.dataset.category === category && !!report.querySelector(".analytics-grid");
    report.hidden = !reuse;
    const loading = el("activityLoading");
    loading.hidden = false;
    loading.querySelector("p").textContent = reuse ? "Atualizando indicadores…" : "Carregando atividade…";
    loading.querySelector(".activity-placeholder").hidden = reuse;
  }
  let flow;
  try {
    const requestFlow = api("workflow?category="+encodeURIComponent(category));
    if(section==="wikiView"){
      [flow]=await Promise.all([requestFlow,withSkeleton(el("docs"),loadLibrary())]);
    }else{
      const [result,assigned]=await Promise.all([requestFlow,api("marks"),import("/charts.bundle.js")]);
      if(request!==viewRequest)return;
      marks=assigned;
      flow=result;
    }
  }
  catch(error) {
    if(request !== viewRequest) return;
    workflowData=null;flowClients.clear();
    if(section === "activityView") {
      window.clearPortalComponent?.(el("activityReport"));
      el("activityLoading").hidden = true;
      el("activityReport").hidden = false;
      el("activityReport").setAttribute("aria-busy","false");
      const retry = button("Tentar novamente",loadView);
      el("activityReport").replaceChildren(node("p","Não foi possível carregar a atividade.","empty-note"),retry);
    } else {
      el("stageFilter").replaceChildren(new Option("Todos os estados",""));
      render(); drawCaseState(docs.find(d=>d.id===selectedDocument)?.client);
    }
    throw error;
  }
  if(request !== viewRequest) return;
  workflowData = flow;
  flowClients = new Map(flow.clients.map(c=>[c.client,c]));
  if (section === "wikiView") {
    const filter = el("stageFilter"), old = filter.value;
    filter.replaceChildren(new Option("Todos os estados",""),new Option("Sem estado","none"),...flow.stages.map(s=>new Option(s.label,s.id)),new Option("Fora da categoria","outside"));
    if ([...filter.options].some(o=>o.value===old)) filter.value=old;
    render();
    drawCaseState(docs.find(d=>d.id===selectedDocument)?.client);
    return;
  }
  const documents = {processando:0, terminado:0, falha:0, semEstado:0}, counts = new Map();
  const assigned = new Set(marks.map(m=>m.client));
  const states = new Map(flow.stages.map(s=>[s.id,s]));
  for(const c of flow.clients){
    counts.set(c.stage,(counts.get(c.stage)||0)+1);
    const group = states.get(c.stage)?.group || (assigned.has(c.client) ? "processando" : "semEstado");
    documents[group] += c.documents;
  }
  const target = el("activityReport");
  target.hidden = false;
  target.dataset.category = category;
  target.setAttribute("aria-busy","false");
  el("activityLoading").hidden = true;
  el("status").textContent = "";
  window.renderActivityCharts(target,profile.role==="dono" ? flow.daily : null,[
    ["Sem estado",counts.get("")||0],...flow.stages.map(s=>[s.label,counts.get(s.id)||0])
  ],documents,{
    clients:flow.clients.length,
    assigned:flow.clients.filter(c=>assigned.has(c.client)).length,
    opened:flow.openedDocuments, served:flow.servedClients,
    onStage(index) {
      const stage = flow.stages[index-1];
      const list = node("div","","activity-clients");
      for (const client of flow.clients.filter(c=>c.stage===(stage?.id || ""))) {
        const item = node("button",client.name,"secondary");
        item.append(node("small",client.documents+(client.documents===1?" documento":" documentos")));
        item.onclick = () => {
          resetCard();
          scopedClient = client.client;
          el("query").value = el("assignment").value = el("category").value = el("stageFilter").value = "";
          render();
          navigateWorkspace("wikiView");
        };
        list.append(item);
      }
      openPanel(stage?.label || "Sem estado",list);
    }
  });
}
