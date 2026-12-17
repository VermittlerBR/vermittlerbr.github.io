function dataTable(labels, caption) {
  const table = node("table");
  table.setAttribute("aria-label", caption);
  const header = table.createTHead().insertRow();
  for (const label of labels) {
    const th = node("th", label);
    th.scope = "col";
    header.append(th);
  }
  table.createTBody();
  return table;
}
const bankPatterns = bankCatalog.map(([key, code, name, pattern]) => ({
  key,
  code,
  name,
  match: new RegExp("\\b(?:" + pattern + ")\\b"),
}));
function bankIcon(item) {
  const raw = [
    item.Banco,
    item["Consignatária"],
    item["Instituição"],
    item.Rubrica,
    item["Discriminação"],
  ].filter(Boolean);
  const id = String(
    item["Código do banco"] ||
      item["ID do banco"] ||
      String(item.Banco || "").match(/^\d{3}\b/)?.[0] ||
      "",
  );
  const bank =
    bankPatterns.find((b) => id && b.code === id.padStart(3, "0")) ||
    raw
      .map((label) => bankPatterns.find((b) => b.match.test(norm(label))))
      .find(Boolean);
  const rubrica =
    String(item.Rubrica || "").match(/^(\d+)\s*-/)?.[1] || item["Código"];
  const label = [
    bank?.name || raw[0] || "Banco não identificado",
    id || bank?.code ? "Banco " + (id || bank.code) : "",
    rubrica ? "Rubrica " + rubrica : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const icon = node("button", null, "contract-bank");
  icon.type = "button";
  icon.title = label;
  icon.setAttribute("aria-label", label);
  const img = node("img");
  img.alt = "";
  img.onerror = () => {
    img.onerror = null;
    img.src = "/portal/bancos/padrao.svg";
  };
  img.src = "/portal/bancos/" + (bank?.key || "padrao") + ".svg";
  if (["daycoval", "ifood", "banpara", "artta", "paycash"].includes(bank?.key))
    icon.classList.add("on-dark");
  icon.append(img);
  icon.onclick = () =>
    (icon.closest(".contracts-panel").querySelector(".bank-info").textContent =
      label);
  return icon;
}
function installmentInfo(item) {
  const parts = String(item.Parcela ?? "").match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
  const valid = parts && +parts[2] > 0 && +parts[1] <= +parts[2];
  const raw = item["Valor da parcela"] ?? item.Valor;
  const amount =
    typeof raw === "number"
      ? raw
      : Number(
          String(raw ?? "")
            .replace(/R\$|\s|\./g, "")
            .replace(",", ".")
            .replace("−", "-") || NaN,
        );
  return {
    paid: valid ? +parts[1] : null,
    total: valid ? +parts[2] : null,
    left: valid ? +parts[2] - +parts[1] : null,
    cents: Number.isFinite(amount) ? Math.round(amount * 100) : null,
  };
}
function paidCell({ paid, total }) {
  const area = node("div", null, "paid-count");
  if (total === null) {
    area.textContent = "—";
    area.title = "Prazo não informado";
    return area;
  }
  const progress = node("progress");
  progress.max = total;
  progress.value = paid;
  progress.setAttribute(
    "aria-label",
    paid + " de " + total + " parcelas pagas",
  );
  area.append(node("strong", paid + "/" + total), progress);
  return area;
}
function remaining({ left, cents }) {
  if (left === null) return document.createTextNode("Prazo não informado");
  const result = document.createDocumentFragment();
  if (cents !== null)
    result.append(node("strong", money((cents * left) / 100)));
  result.append(
    node("small", left + (left === 1 ? " restante" : " restantes")),
  );
  return result;
}
function sortedContracts(rows, order) {
  const entries = rows.map((item) => ({ item, info: installmentInfo(item) }));
  if (!order) return entries;
  const [key, direction] = order.split("-");
  return entries.sort((a, b) => {
    const x = a.info[key],
      y = b.info[key];
    if (x === null || y === null)
      return Number(x === null) - Number(y === null);
    return direction === "asc" ? x - y : y - x;
  });
}
// A versão do PDF permanece intacta. Só completar pares inequívocos no mesmo vínculo.
function portfolioContracts(data, result) {
  const rows = (data.itens || []).map(item => ({ ...item, Origem: "PDF" }));
  if (!result) return rows;
  const digits = value => String(value ?? "").replace(/\D/g, "");
  const identity = data.identificação || {};
  const reg = digits(identity["Matrícula"]);
  if ((reg && reg !== digits(result.reg)) ||
      (digits(identity.CPF) && digits(identity.CPF) !== digits(result.cpf))) return rows;
  const number = value => norm(value).replace(/\s/g,"");
  const card = item => /\b(cartao|cartoes|rmc|rcc)\b/.test(norm([item.Grupo,item.Rubrica,item.Tipo].join(" ")));
  const fromEli = [
    ...(result.contracts || []).filter(c=>!/\b(?:suspens|suspend|exclu)/i.test(c.status||"")),
    ...(result.cards || []).map(c=>({...c, isCard:true})),
  ].map(c=>{
    const total = Number(c.total), left = Number(c.remaining);
    const amount = /^-?\d+(\.\d+)?$/.test(c.amount) ? Number(c.amount) : c.amount;
    const item = {
      Origem:"Eli", Contrato:c.number, Banco:c.bankName || c.bank,
      Grupo:c.isCard ? "Cartão " + (c.type || "") : undefined,
      "Valor da parcela":amount,
      Parcela:c.remaining !== "" && c.remaining != null && Number.isInteger(total) && total>0 &&
        Number.isInteger(left) && left>=0 && left<=total ? (total-left)+"/"+total : undefined,
      "Situação":c.status, "Início":c.start, Fim:c.end, "Taxa":c.rate || c.estimatedRate,
      "Quitação":c.settlement || c.estimatedSettlement, "Valor bruto":c.gross || c.displayGross,
      "Empréstimo":c.loan, "Inclusão":c.included, Coeficiente:c.coefficient,
    };
    return Object.fromEntries(Object.entries(item).filter(([,value])=>value!=null && value!==""));
  });
  const counts = new Map();
  for (const item of fromEli) {
    const key = number(item.Contrato);
    counts.set(key,(counts.get(key)||0)+1);
  }
  for (const item of fromEli) {
    const key = number(item.Contrato);
    const matches = reg && /\d/.test(key) && counts.get(key)===1
      ? rows.filter(r=>r.Origem==="PDF" && number(r.Contrato)===key && card(r)===card(item)) : [];
    if (matches.length!==1) { rows.push(item); continue; }
    const row = matches[0];
    for (const [field,value] of Object.entries(item)) {
      if (field==="Origem") continue;
      if (row[field]==null || row[field]==="") row[field]=value;
      else if (String(row[field])!==String(value)) row[field+" · Eli"]=value;
    }
    row.Origem="PDF + Eli";
  }
  return rows;
}

function contractsPanel(items) {
  const root = node("div", null, "contracts-panel");
  const label = node("label", "Modo avançado", "advanced-toggle"),
    toggle = node("input");
  toggle.type = "checkbox";
  toggle.setAttribute("role", "switch");
  label.prepend(toggle);
  const toolbar = node("div", null, "contract-tools");
  const sortLabel = node("label", "Ordenar por"),
    sort = node("select");
  for (const [value, text] of [
    ["", "Ordem do documento"],
    ["cents-desc", "Maior valor da parcela"],
    ["cents-asc", "Menor valor da parcela"],
    ["left-asc", "Menos parcelas restantes"],
    ["left-desc", "Mais parcelas restantes"],
  ])
    sort.add(new Option(text, value));
  sortLabel.append(sort);
  toolbar.append(sortLabel, label);
  const bankInfo = node("p", "", "bank-info"),
    content = node("div", null, "contract-groups");
  bankInfo.setAttribute("role", "status");
  const groups = new Map([
    ["Contratos", []],
    ["Cartões", []],
    ["Outras rubricas", []],
  ]);
  root.updateRows = (items) => {
    for (const group of groups.values()) group.length=0;
    for (const item of items) {
      const kind = norm(
        [item.Grupo, item.Rubrica, item["Discriminação"], item.Tipo].join(" "),
      );
      const card = /\b(cartao|cartoes|rmc|rcc)\b/.test(kind);
      groups
        .get(
          card
            ? "Cartões"
            : "Contrato" in item || "Valor da parcela" in item || item.Banco
              ? "Contratos"
              : "Outras rubricas",
        )
        .push(item);
    }
    toolbar.hidden = note.hidden = !groups.get("Contratos").length && !groups.get("Cartões").length;
    draw();
    if (!items.length) content.append(node("p","Nenhum contrato ou rubrica identificado."));
  };
  function draw() {
    content.replaceChildren();
    bankInfo.textContent = "";
    for (const [title, rows] of groups) {
      if (!rows.length) continue;
      const basic = !toggle.checked && title !== "Outras rubricas";
      const columns = basic
        ? ["Banco", "Parcela", "Parcelas pagas", "A pagar"]
        : [...new Set(rows.flatMap(Object.keys))];
      const scroll = node("div", null, "table-scroll"),
        table = dataTable(columns, title);
      scroll.tabIndex = 0;
      if (basic) table.className = "basic-contracts";
      for (const { item, info } of sortedContracts(
        rows,
        title === "Outras rubricas" ? "" : sort.value,
      )) {
        const row = table.tBodies[0].insertRow();
        if (basic) {
          const bank = row.insertCell();
          bank.append(bankIcon(item));
          if (item.Origem) bank.append(node("small",item.Origem,"contract-source"));
          row.insertCell().textContent = displayValue(
            "Valor",
            item["Valor da parcela"] ?? item.Valor,
            true,
          );
          row.insertCell().append(paidCell(info));
          row.insertCell().append(remaining(info));
        } else
          for (const key of columns) {
            const cell = row.insertCell();
            if (key === "Banco" || (key === "Rubrica" && !item.Banco))
              cell.append(bankIcon(item));
            if (key === "Parcela" && info.total !== null) {
              cell.append(paidCell(info));
              cell.title = String(item[key]);
              continue;
            }
            cell.append(
              document.createTextNode(
                displayValue(
                  key,
                  item[key],
                  ["Valor", "Valor da parcela"].includes(key),
                ),
              ),
            );
          }
      }
      scroll.append(table);
      content.append(node("h3", title + " (" + rows.length + ")"), scroll);
    }
  }
  sort.onchange = toggle.onchange = () => {
    draw();
    root.closest(".dialog-body")?.scrollTo(0, 0);
  };
  const note = node("small","A pagar soma as parcelas restantes pelo valor atual. A quitação antecipada pode ter outro valor.","contract-note");
  root.append(toolbar,bankInfo,content,note);
  root.updateRows(items);
  return root;
}
function assignmentStrip(clientId) {
  const strip = node("dl", null, "assignment-strip");
  for (const [role, label] of [
    ["vendedor", "Atendente"],
    ["digitador", "Operacional"],
  ]) {
    const pair = node("div"),
      names = marks
        .filter((m) => m.client === clientId && m.role === role)
        .map((m) => m.name);
    pair.append(
      node("dt", label),
      node(
        "dd",
        names.join(", ") || "Sem atribuição",
        names.length ? "assigned" : "unassigned",
      ),
    );
    strip.append(pair);
  }
  return strip;
}
function historyButton(path) {
  const b = node("button", null, "secondary history-button");
  b.type = "button";
  b.title = "Histórico do documento";
  b.setAttribute("aria-label", b.title);
  b.onclick = async () => {
    const content = node("div", "Carregando histórico…");
    const dialog = openPanel(b.title, content, b);
    try {
      const rows = await withSkeleton(content,api(path + "history"),"history");
      if (!dialog.open) return;
      const table = dataTable(["Data", "Movimentação", "Responsável"], b.title);
      for (const h of rows) {
        const row = table.tBodies[0].insertRow();
        for (const v of [
          new Date(h.at).toLocaleString("pt-BR"),
          h.action,
          h.name,
        ])
          row.insertCell().textContent = v;
      }
      content.className = "table-scroll";
      content.replaceChildren(
        rows.length ? table : node("p", "Nenhuma movimentação registrada."),
      );
    } catch (error) {
      if (dialog.open) content.textContent = error.message;
    }
  };
  return b;
}
