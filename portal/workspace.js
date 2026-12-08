let activeView = "documentsView",
  viewRequest = 0,
  logoUrl = "",
  logoTenant = "";
const showWorkspace = sectionMenu("workspaceNav", (view) => {
  activeView = view;
  if (profile) loadView().catch(report);
});
window.addEventListener("workspace-logout", () => {
  ++viewRequest;
  if (logoUrl) URL.revokeObjectURL(logoUrl);
  logoUrl = logoTenant = "";
  el("tenantLogo").hidden = true;
  el("tenantLogo").removeAttribute("src");
  el("employeeUrl").value = "";
  el("inviteOutput").hidden = true;
  activeView = "documentsView";
  // Reset navigation after the account is cleared.
  queueMicrotask(() => showWorkspace("documentsView"));
});
el("workflowCategory").onchange = () => showWorkspace("activityView");
async function updateWorkspace(me) {
  const categories = el("workflowCategory"),
    selected = categories.value;
  categories.replaceChildren(
    ...me.categories.map((c) => new Option(c.label, c.id)),
  );
  if (me.categories.some((c) => c.id === selected)) categories.value = selected;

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
  if (activeView === "employeesView" && me.role !== "dono")
    showWorkspace("documentsView");
  else await loadView();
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
    el("status").textContent = "Convite copiado.";
  } catch {
    el("employeeUrl").select();
  }
};
async function loadView() {
  const request = ++viewRequest;
  if (activeView === "employeesView") {
    const employees = await api("employees");
    if (request !== viewRequest) return;
    const seats = profile.company?.seats;
    el("employees").replaceChildren(
      node("h2", "Permissões"),
      node(
        "p",
        employees.length +
          " funcionários · " +
          (seats === -1 ? "sem limite" : "limite de " + seats),
      ),
    );
    for (const e of employees) {
      const card = node("article", null, "manage-card");
      const upload = permission("Enviar PDFs e fichas", e.upload),
        manage = permission(
          "Assinar, atualizar estados e concluir atendimentos",
          e.manage,
        );
      card.append(
        node("h3", e.name),
        node(
          "small",
          e.login +
            " · " +
            (e.role === "vendedor" ? "Atendente" : "Operacional"),
        ),
        upload.field,
        manage.field,
        button("Salvar permissões", async () => {
          await api("employees/permissions", {
            id: e.id,
            upload: upload.input.checked,
            manage: manage.input.checked,
          });
          el("status").textContent = "Permissões atualizadas.";
        }),
      );
      el("employees").append(card);
    }
  } else if (activeView === "activityView") {
    const [flow, assigned] = await Promise.all([
      api(
        "workflow?category=" + encodeURIComponent(el("workflowCategory").value),
      ),
      api("marks"),
    ]);
    if (request === viewRequest) drawActivity(flow, assigned);
  }
}
function bars(title, values) {
  const chart = node("article", null, "manage-card");
  chart.append(node("h3", title));
  const max = Math.max(1, ...values.map((v) => v[1]));
  for (const [label, value] of values) {
    const row = node("div", null, "chart-row"),
      bar = node("meter");
    bar.min = 0;
    bar.max = max;
    bar.value = value;
    bar.setAttribute("aria-label", label);
    row.append(node("span", label), bar, node("strong", String(value)));
    chart.append(row);
  }
  if (!values.length)
    chart.append(node("small", "Nenhuma abertura registrada no período."));
  return chart;
}
function drawActivity(flow, assigned) {
  const root = el("activityReport"),
    counts = new Map(),
    documents = { processando: 0, terminado: 0, falha: 0 };
  const states = new Map(flow.stages.map((s) => [s.id, s]));
  root.replaceChildren();
  const signatureMap = new Map();
  for (const mark of assigned) {
    if (!signatureMap.has(mark.client)) signatureMap.set(mark.client, []);
    signatureMap.get(mark.client).push(mark);
  }
  for (const client of flow.clients) {
    counts.set(client.stage, (counts.get(client.stage) || 0) + 1);
    const group =
      states.get(client.stage)?.group ||
      (signatureMap.has(client.client) ? "processando" : null);
    if (group) documents[group] += client.documents;
  }
  if (profile.role === "dono") {
    const metrics = node("div", null, "metrics");
    for (const [label, value] of [
      ["Clientes atendidos · 30 dias", flow.servedClients],
      [
        "Clientes com assinatura",
        flow.clients.filter((c) => signatureMap.has(c.client)).length,
      ],
      ["Documentos abertos · 30 dias", flow.openedDocuments],
      ["Documentos em processamento", documents.processando],
      ["Documentos terminados (pagos)", documents.terminado],
      ["Documentos em estado de falha", documents.falha],
    ]) {
      const cell = node("div", label);
      cell.append(node("strong", String(value)));
      metrics.append(cell);
    }
    root.append(
      metrics,
      bars(
        "Aberturas por dia · últimos 30 dias",
        flow.daily.map((d) => [d.day.split("-").reverse().join("/"), d.opens]),
      ),
      bars("Clientes por estado", [
        ["Sem estado", counts.get("") || 0],
        ...flow.stages.map((s) => [s.label, counts.get(s.id) || 0]),
      ]),
    );
  }
  root.append(node("h2", "Clientes · " + flow.label));
  if (!flow.clients.length)
    root.append(
      node("p", "Nenhum extrato ou contracheque SIAPE identificado."),
    );
  for (const client of flow.clients) {
    const card = node("article", null, "manage-card"),
      signatures = signatureMap.get(client.client) || [];
    card.append(
      node("h3", client.name),
      node("p", states.get(client.stage)?.label || "Sem estado"),
    );
    for (const [role, label] of [
      ["vendedor", "Atendente"],
      ["digitador", "Operacional"],
    ])
      card.append(
        node(
          "small",
          label +
            " · " +
            (signatures
              .filter((m) => m.role === role)
              .map((m) => m.name)
              .join(", ") || "Sem assinatura"),
        ),
      );
    if (
      profile.role === "dono" ||
      (client.assigned && profile.permissions.manage)
    ) {
      const select = node("select"),
        label = node("label", "Novo estado");
      select.append(new Option("Selecione um estado", ""));
      for (const s of flow.stages.filter(
        (s) => profile.role === "dono" || s.role === profile.role,
      ))
        select.append(new Option(s.label, s.id));
      label.append(select);
      card.append(
        label,
        button("Salvar estado", async () => {
          if (!select.value) throw Error("Selecione um estado.");
          try {
            await api("workflow/stage", {
              category: flow.category,
              client: client.client,
              stage: select.value,
              version: client.version,
            });
            el("status").textContent = "Estado atualizado.";
          } finally {
            await loadView();
          }
        }),
      );
    }
    root.append(card);
  }
}
