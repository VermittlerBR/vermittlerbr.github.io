const bankAliases = [
  ["bb", /\b(banco do brasil|bb)\b/], ["brb", /\bbrb\b|banco de brasilia/],
  ["bradesco", /\bbradesco\b/], ["caixa", /\b(cef|caixa economica|caixa federal)\b/],
  ["itau", /\bitau\b/], ["santander", /\bsantander\b/], ["bmg", /\bbmg\b/],
  ["pan", /\b(banco pan|panamericano)\b/], ["daycoval", /\bdaycoval\b/],
  ["safra", /\bsafra\b/], ["inter", /\bbanco inter\b/],
  ["sicredi", /\bsicredi\b/], ["sicoob", /\bsicoob\b/], ["c6", /\bc6\b/],
];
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
function contractsPanel(items) {
  const scroll = node("div", null, "table-scroll");
  if (!items.length) {scroll.append(node("p","Nenhum contrato ou rubrica identificado.")); return scroll;}
  const columns = [...new Set(items.flatMap(Object.keys))];
  const table = dataTable(columns, "Contratos e rubricas");
  for (const item of items) {
    const row = table.tBodies[0].insertRow();
    for (const key of columns) {
      const td = row.insertCell();
      const text = displayValue(key, item[key], ["Valor", "Valor da parcela"].includes(key));
      const bank = ["Banco", "Rubrica", "Consignatária", "Instituição"].includes(key) && bankAliases.find(([,pattern]) => pattern.test(norm(item[key])));
      if (bank) {
        const wrap = node("span",null,"bank-name"), img = node("img");
        img.src = "/portal/bancos/" + bank[0] + ".svg"; img.alt = ""; img.loading = "lazy";
        wrap.append(img, document.createTextNode(text)); td.append(wrap);
      } else td.textContent = text;
    }
  }
  scroll.tabIndex = 0;
  scroll.setAttribute("role","region"); scroll.setAttribute("aria-label","Tabela de contratos e rubricas");
  scroll.append(table);
  return scroll;
}
function assignmentStrip(clientId) {
  const strip = node("dl",null,"assignment-strip");
  for (const [role, label] of [["vendedor","Atendente"],["digitador","Operacional"]]) {
    const pair = node("div"), names = marks.filter(m => m.client === clientId && m.role === role).map(m=>m.name);
    pair.append(node("dt",label),node("dd",names.join(", ") || "Sem atribuição", names.length ? "assigned" : "unassigned"));
    strip.append(pair);
  }
  return strip;
}
function historyButton(path) {
  const b = node("button",null,"secondary history-button");
  b.type="button"; b.title="Histórico do documento"; b.setAttribute("aria-label",b.title);
  b.onclick = async () => {
    const content = node("div","Carregando histórico…");
    const dialog = openPanel(b.title,content,b);
    try {
      const rows = await api(path + "history");
      if (!dialog.open) return;
      const table = dataTable(["Data","Movimentação","Responsável"],b.title);
      for (const h of rows) {
        const row = table.tBodies[0].insertRow();
        for (const v of [new Date(h.at).toLocaleString("pt-BR"), h.action, h.name]) row.insertCell().textContent = v;
      }
      content.className = "table-scroll";
      content.replaceChildren(rows.length ? table : node("p","Nenhuma movimentação registrada."));
    } catch (error) { if (dialog.open) content.textContent = error.message; }
  };
  return b;
}
