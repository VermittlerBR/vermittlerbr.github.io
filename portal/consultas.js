function lookupPanel(container,identity,request=false){
  const box=node("section",null,"lookup-result");
  container.replaceChildren(box);
  const title=node("div",null,"panel-heading"),state=node("span","Consultando…"),content=node("div");
  title.append(node("h3","SIAPE · Eli Promotora"),state);
  const retry=button("Consultar novamente",()=>load(true));
  retry.className="secondary";retry.hidden=true;
  box.append(title,content,retry);
  let loading=false;
  async function load(start){
    if(loading || !box.isConnected)return;
    loading=true;
    retry.hidden=true;
    try{
      const r=await api("lookups",{...identity,request:start});
      if(!box.isConnected)return;
      const messages={waiting:r.priority?"Na fila · prioridade automática":"Aguardando agente",running:"Consultando a Eli…",idle:"Sem consulta",unavailable:"CPF ausente ou inválido",done:"Consulta concluída",failed:"Consulta não concluída"};
      const errors={no_siape:"Nenhum vínculo SIAPE disponível para este CPF.",login:"Agente aguardando login",timeout:"Tempo de espera esgotado",mismatch:"CPF divergente. Dados descartados.",layout:"Formato da página não reconhecido",not_found:"Cliente não encontrado"};
      state.textContent=errors[r.error]||messages[r.state];
      if(r.state==="waiting"&&!r.error && r.availability!=="ready")
        state.textContent+=r.availability==="login"?" · Aguardando login na Eli":" · Servidor offline";
      const waiting=["waiting","running"].includes(r.state);
      content.replaceChildren();
      if(r.result?.scheme==="SIAPE")renderLookup(content,r.result,r.updated,r.state!=="done",!!identity.doc);
      retry.hidden=waiting||r.state==="unavailable"||profile?.permissions?.manage===false;
      retry.textContent=r.state==="idle"?"Consultar CPF":"Consultar novamente";
      if(waiting)setTimeout(()=>load(false),document.hidden?30000:5000);
    }catch(e){state.textContent=e.message;retry.hidden=false;}
    finally{loading=false;}
  }
  load(request);
}

function renderLookup(root,d,at,previous,compact=false){
  const show=v=>v==null||v===""||/NaN|undefined/.test(String(v))?"—":String(v);
  const brl=v=>/^[-+]?\d+(\.\d+)?$/.test(v)?money(Number(v)):show(v);
  const displayCpf=String(d.cpf).replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,"$1.$2.$3-$4");
  const stamp=(previous?"Último resultado disponível · ":"Atualizado em ")+new Date(at).toLocaleString("pt-BR");
  if(compact){
    root.append(node("strong",d.name),node("p",stamp),node("p","Matrícula "+show(d.reg)+" · "+show(d.org)),node("p","Líquida facultativa "+show(d.free)));
    const details=node("details");
    details.append(node("summary","Contratos da Eli ("+d.contracts.length+")"));
    for(const c of d.contracts){
      const item=node("article");
      item.append(node("strong",(c.bankName||"Banco "+c.bank)+" · "+brl(c.amount)),node("p",progress(c)));
      details.append(item);
    }
    root.append(details,button("Ver ficha SIAPE completa",()=>{
      navigateWorkspace("lookupView");
      el("lookupCpf").value=displayCpf;
      lookupPanel(el("lookupOutput"),{cpf:d.cpf});
    }));
    return;
  }
  function progress(c){
    return c.total&&c.remaining&&Number.isInteger(+c.total)&&Number.isInteger(+c.remaining)&&+c.total>0&&+c.remaining>=0&&+c.remaining<=+c.total?
      (+c.total-Number(c.remaining))+"/"+c.total+" pagas · "+c.remaining+" restantes":"Prazo a conferir · restantes informadas "+show(c.remaining);
  }
  function group(title){
    const box=node("section",null,"si-box");
    box.append(node("h3",title));
    return box;
  }
  function pairs(values){
    const list=node("dl");
    for(const [label,value] of values){
      const row=node("div");
      row.append(node("dt",label),node("dd",show(value)));
      list.append(row);
    }
    return list;
  }
  const header=node("div",null,"si-head");
  header.append(node("h2",d.name),node("small",stamp));
  const personal=group("Dados pessoais"), side=group("Vínculo e remuneração");
  personal.append(pairs([["CPF",displayCpf],["Matrícula",d.reg],["Órgão",d.org],["Cidade",d.city],["Valor bruto",d.gross],["Líquida compulsória",d.compulsory],["Líquida facultativa",d.free]]));
  side.append(pairs([["Nascimento",d.birth],["Bloqueado",d.blocked],["Situação",d.status],["Pensão",d.pension],["Regime jurídico",d.legal],["Base",d.base],["Desconto",d.discount],["Líquida cartão",d.card],["Líquida cartão benefício",d.benefitCard]]));
  const grid=node("div",null,"si-grid");
  grid.append(personal,side);
  const more=node("details",null,"si-extra"),extra=node("div",null,"si-grid");
  more.append(node("summary","Endereço, filiação e dados bancários"),extra);
  extra.append(pairs([["Endereço",d.address],["Bairro",d.district],["CEP",d.zip],["Mãe",d.mother]]),pairs([["Banco",d.bank],["Tipo",d.accountType],["Agência",d.branch],["Conta",d.account]]));
  const middle=node("div",null,"si-grid"),margins=node("div",null,"si-margins");
  for(const [label,value,caption] of [
    ["Margem consignável",d.loanMargin,"Liberando "+show(d.released)],
    ["Margem cartão",d.cardMargin,"Limite "+show(d.cardLimit)+" · Saque "+show(d.cardCash)],
    ["Cartão benefício",d.benefitMargin,"Limite "+show(d.benefitLimit)+" · Saque "+show(d.benefitCash)],
    ["Margem do refinanciamento",d.refinMargin,"Coeficiente "+show(d.refinCoefficient)]]){
    const card=node("div");
    card.append(node("small",label),node("strong",show(value)),node("small",caption));
    margins.append(card);
  }
  const phones=group("Telefones");
  for(const tel of d.phones||[]){
    const line=node("div",null,"si-phone");
    line.append(node("strong",tel.number),node("small",[tel.source,tel.quality].filter(Boolean).join(" · ")),button("Copiar",async()=>{await navigator.clipboard.writeText(tel.number);panelNotice("Telefone copiado.");}));
    phones.append(line);
  }
  if(!d.phones?.length)phones.append(node("p","Sem telefones informados."));
  middle.append(margins,phones);
  root.replaceChildren(header,grid,more,middle);
  function table(title,columns,items,totals=[]){
    const box=group(title+" ("+items.length+")");
    root.append(box);
    if(!items.length){box.append(node("p","Nenhum registro informado."));return;}
    const scroll=node("div",null,"si-scroll"),t=dataTable(columns.map(x=>x[0]),title);
    scroll.append(t);box.append(scroll);
    for(const item of items){
      const row=t.tBodies[0].insertRow();
      for(const [,key] of columns){
        const td=row.insertCell();
        const value=show(typeof key==="function"?key(item):item[key]);
        if(key==="bankName"||key==="bank"){
          const code=value.match(/^\d{1,4}/)?.[0],bank=bankPatterns.find(b=>code&&b.code===code.padStart(3,"0"));
          const img=node("img");img.alt="";img.src="/portal/bancos/"+(bank?.key||"padrao")+".svg";td.append(img);
        }
        td.append(value);
      }
    }
    const lines=totals.filter(v=>show(v)!=="—");
    if(lines.length)box.append(node("p",lines.join("   ·   "),"si-totals"));
  }
  const base=[["Banco","bank"],["Contrato","number"]];
  const totals=d.totals?.refin||[];
  table("Contratos",[["Banco","bankName"],["Contrato","number"],["Parcela",c=>brl(c.amount)],["Parcelas",progress],["Taxa estimada","estimatedRate"],["Valor bruto",c=>c.displayGross||brl(c.gross)],["Quitação simulada","estimatedSettlement"],["Valor liberado","released"],["Situação","status"],["Taxa registrada","rate"],["Quitação registrada",c=>brl(c.settlement)],["Início","start"],["Fim","end"],["Inclusão","included"],["Empréstimo",c=>brl(c.loan)],["Coeficiente","coefficient"]],d.contracts,totals.map((v,i)=>[v,"Parcelas "+v,"Restantes "+v,"Bruto "+v,"Quitação "+v,"Liberado "+v][i]));
  const cards=node("div",null,"si-cards");
  for(const [type,label] of [["RMC","Cartão consignável"],["RCC","Cartão benefício"]]){
    table(label+" · "+type,[...base,["Valor da parcela","amount"]],(d.cards||[]).filter(c=>c.type===type));
    cards.append(root.lastElementChild);
  }
  root.append(cards);
  if(d.excluded?.length)table("Contratos fora da simulação",[...base,["Parcela","amount"],["Motivo","reason"]],d.excluded);
  table("Simulador de portabilidade",[...base,["Taxa estimada","rate"],["Prazo","remaining"],["Parcela","amount"],["Parcela nova","next"],["Margem oriunda","margin"],["Quitação","settlement"],["Troco","change"]],d.ports||[],d.totals?.port);
}
document.getElementById("lookupForm").onreset=()=>document.getElementById("lookupOutput").replaceChildren();
document.getElementById("lookupForm").onsubmit=e=>{
  e.preventDefault();
  const cpf=el("lookupCpf").value.replace(/\D/g,"");
  if(cpf.length!==11){el("lookupOutput").textContent="Informe os 11 dígitos do CPF.";return;}
  lookupPanel(el("lookupOutput"),{cpf},true);
};
window.addEventListener("workspace-logout",()=>{
  el("lookupForm").reset();el("lookupOutput").replaceChildren();
});
