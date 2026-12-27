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
const loadingColumns = {
  employees:["Funcionário","Perfil","Permissões","Gerenciar"],
  clientDirectory:["Cliente","Documentos","Atendente","Operacional"],
  accounts:["Usuário / empresa","Acesso","PDFs enviados","Uso em 30 dias","Gerenciar"],
  history:["Data","Movimentação","Responsável"]
};
function pendingLayout(kind) {
  const make=(tag,cls,...children)=>{
    const item=document.createElement(tag);
    item.className=cls;
    item.append(...children);
    return item;
  };
  const root=make(kind==="docs"?"li":"div","pending-layout");
  root.setAttribute("aria-hidden","true");
  const bar=(width,cls="")=>{
    const shape=make("span","ghost "+cls);
    shape.style.width=width;
    return shape;
  };
  const pair=(i=0)=>make("div","ghost-pair",bar(["76%","58%","85%"][i%3]),bar("49%"));
  const row=(...parts)=>make("div","ghost-row",...parts);
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const columns=loadingColumns[kind];
  if(columns){
    const table=document.createElement("table"),head=table.createTHead().insertRow();
    for(const title of columns)head.append(make("th","",title));
    const body=table.createTBody();
    for(let i=0;i<4;i++){
      const tr=body.insertRow();
      for(const title of columns){
        const cell=tr.insertCell();
        if(title==="Permissões"){
          cell.append(bar("52px","tag-shape"));
          if(i%2===0)cell.append(bar("90px","tag-shape"));
        }else if(title==="Gerenciar")cell.append(bar("67px","action-shape"));
        else if(title==="Documentos")cell.append(bar("16px"));
        else if(["Cliente","Funcionário","Usuário / empresa"].includes(title))cell.append(pair(i));
        else cell.append(bar(["74%","58%","84%"][i%3]));
      }
    }
    root.append(table);
    return root;
  }
  const fields=()=>make("div","ghost-fields",...repeat(8,i=>row(bar("22%"),bar(i%2?"48%":"64%"))));
  const card=i=>make("div","ghost-card",pair(i),row(bar("32%"),bar("48%")),row(bar("45%"),bar("30%","action-shape")));
  const cards=(...items)=>make("div","ghost-cards",...items);
  switch(kind){
    case "profile":
    case "profileOwner":
      root.append(cards(...repeat(kind==="profileOwner"?2:1,i=>
        make("div","ghost-card",bar("42%"),...repeat(4,j=>row(pair(i+j),bar("36%","action-shape")))))));
      break;
    case "overviewArea":root.append(cards(...repeat(3,card)));break;
    case "lookup":
      root.append(fields(),cards(make("div","ghost-card",...repeat(2,i=>row(pair(i),pair(i+1)))),make("div","ghost-card",bar("32%"),...repeat(2,i=>row(bar("48%"),bar("60px","action-shape"))))));
      break;
    case "card":root.append(pair(),row(...repeat(3,()=>bar("26%","action-shape"))),fields());break;
    case "docs":root.append(...repeat(3,i=>row(pair(i),bar("30%","action-shape"))));break;
    case "pdf":root.append(make("div","ghost-sheet",pair(),...repeat(4,()=>row(bar("93%")))));break;
    case "adminCharts":root.append(cards(...repeat(2,i=>make("div","ghost-card",bar("48%"),row(make("div","ghost-ring"),pair(i))))));break;
    case "pendingDocs":root.append(row(pair(),bar("25%","action-shape"),bar("25%","action-shape")));break;
    case "companies":case "limits":case "subscriptions":case "agentList":root.append(cards(...repeat(3,card)));break;
    default:throw Error("Área de carregamento desconhecida");
  }
  return root;
}
async function withSkeleton(area, request, kind=area.id) {
  if(area.children.length && !area.firstElementChild.classList.contains("pending-layout"))return request;
  const placeholder=pendingLayout(kind);
  area.replaceChildren(placeholder);
  area.setAttribute("aria-busy","true");
  area.pendingLayout=placeholder;
  try{return await request;}
  finally{
    placeholder.remove();
    if(area.pendingLayout===placeholder){
      area.removeAttribute("aria-busy");
      delete area.pendingLayout;
    }
  }
}

function openPanel(title, content, trigger = document.activeElement) {
  closePanel();
  const dialog = document.createElement("dialog");
  dialog.className = "portal-dialog";
  dialog.setAttribute("aria-labelledby", "dialogTitle");
  const head = document.createElement("div");
  head.className = "dialog-head";
  const heading = document.createElement("h2");
  heading.id = "dialogTitle";
  heading.textContent = title;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "secondary dialog-close";
  close.setAttribute("aria-label", "Fechar janela");
  close.textContent = "×";
  close.onclick = () => dialog.close();
  const placeholder = document.createComment("conteúdo da janela");
  const hidden = content.hidden;
  if (content.parentNode) content.replaceWith(placeholder);
  content.hidden = false;
  head.append(heading, close);
  const body = document.createElement("div");
  body.className = "dialog-body";
  const status = document.createElement("p");
  status.className = "dialog-status";
  status.setAttribute("role", "status");
  body.append(content,status);
  dialog.append(head,body);
  document.body.append(dialog);
  const cleanup = () => {
    if (!dialog.isConnected) return;
    content.hidden = hidden;
    placeholder.replaceWith(content);
    dialog.remove();
    if (trigger?.isConnected && trigger.getClientRects().length && !document.querySelector("dialog[open]")) trigger.focus();
  };
  dialog.onclose = cleanup;
  dialog.restorePanel = cleanup;
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  };
  dialog.showModal();
  return dialog;
}
function closePanel() {
  const dialog = document.querySelector("dialog.portal-dialog");
  if (dialog) {dialog.close(); dialog.restorePanel();}
}
function panelNotice(message) {
  const target = document.querySelector("dialog[open] .dialog-status") || document.getElementById("status");
  target.textContent = message;
}
document.addEventListener("click", event => {
  const trigger = event.target.closest("[data-panel]");
  if (trigger) openPanel(trigger.dataset.title || trigger.textContent.trim(), document.getElementById(trigger.dataset.panel), trigger);
});
