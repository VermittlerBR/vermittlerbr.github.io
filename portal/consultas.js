function lookupPanel(container,identity,request=false){
  const box=node("section",null,"lookup-result");
  container.replaceChildren(box);
  const title=node("div",null,"panel-heading"),state=node("span","Consultando…"),content=node("div");
  title.append(node("h3","SIAPE · Eli Promotora"),state);
  const retry=button("Consultar novamente",()=>load(true));
  retry.className="secondary";retry.hidden=true;
  box.append(title,content,retry);
  let loading=false,startedAt=Date.now();
  async function load(start){
    if(loading || !box.isConnected)return;
    loading=true;
    if(start)startedAt=Date.now();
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
      if(r.expiresAt)state.textContent+=" · Válida até "+new Date(r.expiresAt).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});
      retry.hidden=!!r.expiresAt||waiting||r.state==="unavailable"||profile?.permissions?.manage===false;
      retry.textContent=r.state==="idle"?"Consultar CPF":"Consultar novamente";
      if(waiting){
        const active=r.state==="running"||r.availability==="ready";
        const delay=active&&Date.now()-startedAt<20000?(r.state==="running"?2000:3000):5000;
        setTimeout(()=>load(false),document.hidden?30000:delay);
      }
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
    const heading=node("h3",title);
    const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");
    icon.setAttribute("viewBox","0 0 24 24");icon.setAttribute("aria-hidden","true");
    const path=document.createElementNS(icon.namespaceURI,"path");
    path.setAttribute("d",title.startsWith("Dados")?"M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2":
      title.startsWith("Cartão")?"M2 5h20v14H2zM2 10h20M6 15h4":
      title.startsWith("Simulador")?"M4 7h16l-4-4M20 17H4l4 4":
      title==="Telefones"?"M7 2h10v20H7zM11 18h2":
      title.startsWith("Vínculo")?"M2 9l10-6 10 6zM5 12v6m7-6v6m7-6v6M2 21h20":"M5 2h14v20H5zM9 8h6M9 12h6M9 16h4");
    icon.append(path);heading.prepend(icon);box.append(heading);
    return box;
  }
  const grid=node("section",null,"si-record");
  grid.setAttribute("aria-label","Ficha do cliente");
  const updated=node("small",stamp,"si-stamp");
  function fields(items){
    const list=node("dl");
    for(const [label,value,copy] of items){
      if(show(value)==="—")continue;
      const field=node("div"),dd=node("dd",show(value));
      if(copy){
        const action=button("",async()=>{
          try{await navigator.clipboard.writeText(String(value));panelNotice(label+" copiado.");}
          catch{panelNotice("Selecione o texto para copiar.");}
        });
        action.className="si-copy";
        action.title="Copiar "+label.toLowerCase();
        action.setAttribute("aria-label",action.title);
        dd.append(action);
      }
      field.append(node("dt",label),dd);
      list.append(field);
    }
    return list;
  }
  function line(left,right){
    const row=node("div",null,"si-line");
    row.append(fields(left),fields(right));
    if(row.querySelector("dd"))grid.append(row);
  }
  line([["Nome",d.name,true]],[["Nascimento",d.birth],["Bloqueado",d.blocked]]);
  line([["CPF",displayCpf,true]],[["Situação",d.status]]);
  line([["Matrícula",d.reg,true]],[["Pensão",d.pension]]);
  line([["Órgão",d.org]],[["Regime jurídico",d.legal]]);
  line([["Cidade",d.city],["Valor bruto",d.gross]],[["Base",d.base],["Desconto",d.discount]]);
  line([["Líquida compulsória",d.compulsory],["Líquida facultativa",d.free]],[["Líquida cartão",d.card],["Líquida cartão benefício",d.benefitCard]]);
  line([["Endereço",d.address]],[["Bairro",d.district],["CEP",d.zip]]);
  line([["Mãe",d.mother]],[["Banco",d.bank]]);
  line([["Tipo de conta",d.accountType]],[["Agência",d.branch],["Conta",d.account]]);
  grid.append(updated);
  const middle=node("div",null,"si-grid"),margins=node("div",null,"si-margins");
  for(const [label,value,caption] of [
    ["Margem consignável",d.loanMargin,"Liberando "+show(d.released)],
    ["Margem cartão",d.cardMargin,"Limite "+show(d.cardLimit)+" · Saque "+show(d.cardCash)],
    ["Cartão benefício",d.benefitMargin,"Limite "+show(d.benefitLimit)+" · Saque "+show(d.benefitCash)],
    ["Margem do refinanciamento",d.refinMargin,"Coeficiente "+show(d.refinCoefficient)]]){
    if(show(value)==="—")continue;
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
  root.replaceChildren(grid,middle);
  function bankCell(td,value){
    const code=value.match(/^\d{1,4}/)?.[0];
    const bank=bankPatterns.find(b=>code&&b.code===code.padStart(3,"0"))||
      bankPatterns.find(b=>b.match.test(norm(value)));
    const logo=node("img");
    logo.alt="";logo.src="/portal/bancos/"+(bank?.key||"padrao")+".svg";
    logo.title=value;td.append(logo,value);
  }
  function table(title,columns,items,totals=[]){
    const box=group(title+" ("+items.length+")");
    root.append(box);
    if(!items.length){box.append(node("p","Nenhum registro informado."));return;}
    columns=columns.filter(([,key])=>items.some(item=>show(typeof key==="function"?key(item):item[key])!=="—"));
    const scroll=node("div",null,"si-scroll"),t=dataTable(columns.map(x=>x[0]),title);
    scroll.append(t);box.append(scroll);
    for(const item of items){
      const row=t.tBodies[0].insertRow();
      for(const [,key] of columns){
        const td=row.insertCell();
        const value=show(typeof key==="function"?key(item):item[key]);
        if(key==="bankName"||key==="bank")bankCell(td,value);
        else td.append(value);
      }
    }
    const lines=totals.filter(v=>show(v)!=="—");
    if(lines.length)box.append(node("p",lines.join("   ·   "),"si-totals"));
  }
  const base=[["Banco","bank"],["Contrato","number"]];
  const inactive=c=>/\b(?:suspens|suspend|exclu)/i.test(c.status||"");
  const contracts=d.contracts.filter(c=>!inactive(c));
  const excluded=[...(d.excluded||[]),...d.contracts.filter(inactive).map(c=>({
    bank:c.bankName||c.bank,number:c.number,amount:brl(c.amount),reason:c.status
  }))];
  const totals=contracts.length===d.contracts.length?d.totals?.refin||[]:[];
  table("Contratos",[["Banco","bankName"],["Contrato","number"],["Parcela",c=>brl(c.amount)],["Parcelas",progress],["Taxa estimada","estimatedRate"],["Valor bruto",c=>c.displayGross||brl(c.gross)],["Quitação simulada","estimatedSettlement"],["Valor liberado","released"],["Situação","status"],["Taxa registrada","rate"],["Quitação registrada",c=>brl(c.settlement)],["Início","start"],["Fim","end"],["Inclusão","included"],["Empréstimo",c=>brl(c.loan)],["Coeficiente","coefficient"]],contracts,totals.map((v,i)=>[v,"Parcelas "+v,"Restantes "+v,"Bruto "+v,"Quitação "+v,"Liberado "+v][i]));
  const cards=node("div",null,"si-cards");
  for(const [type,label] of [["RMC","Cartão consignável"],["RCC","Cartão benefício"]]){
    table(label+" · "+type,[...base,["Valor da parcela","amount"]],(d.cards||[]).filter(c=>c.type===type));
    cards.append(root.lastElementChild);
  }
  root.append(cards);
  if(excluded.length){
    const details=node("details",null,"si-inactive");
    const title="Contratos suspensos ou excluídos";
    details.append(node("summary",title+" ("+excluded.length+")"));
    table(title,[...base,["Parcela","amount"],["Motivo","reason"]],excluded);
    const box=root.lastElementChild;
    box.querySelector("h3").remove();
    details.append(box);
    root.append(details);
  }
  const sim=group("Simulador de portabilidade"),controls=node("div",null,"si-controls");
  const offers=d.offers||[];
  function field(label,input){
    const wrap=node("label",label);
    wrap.append(input);controls.append(wrap);return input;
  }
  function decimal(label,value){
    const input=field(label,node("input"));
    input.inputMode="decimal";input.value=value;return input;
  }
  function number(v){
    let s=String(v??"").replace(/R\$|\s|%/g,"");
    if(s.includes(","))s=s.replaceAll(".","").replace(",",".");
    return /^-?\d+(\.\d+)?$/.test(s)?Number(s):NaN;
  }
  const select=field("Tabela comercial",node("select"));
  select.append(new Option("Simulação manual · Refinanciamento",""),new Option("Simulação manual · Redução","reduce"));
  offers.forEach((o,i)=>select.append(new Option(o.label,String(i))));
  const margin=decimal("Margem do Refin (R$)",(d.refinMargin||"0,00").replace(/R\$\s*/,""));
  const coef=decimal("Coeficiente do Refin",d.refinCoefficient||"");
  const summary=node("div",null,"si-summary"),output=node("div");
  summary.setAttribute("aria-live","polite");
  sim.append(controls,summary,output);
  root.append(sim);
  const initial=coef.value,choices=new Map();
  function calculate(){
    const offer=offers[select.selectedIndex-2],reduce=(offer?.mode||select.value)==="reduce";
    margin.disabled=reduce;
    coef.parentNode.firstChild.textContent=reduce?"Coeficiente de redução":"Coeficiente do Refin";
    const k=number(coef.value),extra=reduce?0:number(margin.value);
    summary.replaceChildren();output.replaceChildren();
    if(!(k>0&&k<=1)||!Number.isFinite(extra)||extra<0){
      summary.append(node("span","Informe um coeficiente maior que zero e até 1 e uma margem não negativa."));return;
    }
    const cents=v=>Math.round(v*100)/100;
    const rows=[];
    for(const c of contracts){
      const amount=number(c.amount),balance=number(c.estimatedSettlement||c.settlement);
      if(!(amount>0&&balance>=0))continue;
      const rate=number(c.estimatedRate||c.rate),paid=number(c.total);
      const change=amount/k-balance,next=balance*k;
      if(offer){
        const out=(v,min,max)=>(+min>0&&!(v>=+min))||(+max>0&&!(v<=+max));
        if(!offer.banks.includes(Number(c.sourceBank||c.bank))||out(amount,offer.minAmount)||
          out(balance,offer.minBalance)||out(rate,offer.minRate,offer.maxRate)||
          out(paid,offer.minTerm,offer.maxTerm)||(!reduce&&change<+offer.minChange))continue;
      }
      rows.push({...c,bank:c.bankName||c.bank,amount:money(amount),balance:money(balance),next:money(next),
        delta:cents(reduce?amount-next:change),contract:c,selected:choices.get(c)??(!!offer|| (reduce?amount>next:change>0))});
    }
    function update(){
      summary.replaceChildren();
      const chosen=rows.filter(r=>r.selected);
      const bonus=cents(extra/k);
      for(const [label,value] of [["Selecionados",chosen.length+" de "+rows.length],
        ...(!reduce?[["Liberado pela margem",money(bonus)]]:[]),
        [reduce?"Economia mensal":"Troco total estimado",money(chosen.reduce((sum,r)=>sum+r.delta,bonus))]]){
        const part=node("div");part.append(node("small",label),node("strong",value));summary.append(part);
      }
    }
    update();
    if(!rows.length){output.append(node("p","Nenhum contrato com dados suficientes para esta simulação."));return;}
    const cols=["Incluir","Banco","Contrato","Parcela","Quitação",...(reduce?["Nova parcela","Margem oriunda"]:["Troco estimado"])];
    const t=dataTable(cols,"Simulação por contrato"),scroll=node("div",null,"si-scroll");
    scroll.append(t);output.append(scroll);
    for(const r of rows){
      const tr=t.tBodies[0].insertRow(),check=node("input");
      check.type="checkbox";check.checked=r.selected;check.setAttribute("aria-label","Incluir contrato "+r.number);
      check.onchange=()=>{r.selected=check.checked;choices.set(r.contract,r.selected);update()};
      tr.insertCell().append(check);bankCell(tr.insertCell(),r.bank);
      for(const v of [r.number,r.amount,r.balance,...(reduce?[r.next]:[]),money(r.delta)])tr.insertCell().textContent=v;
    }
  }
  select.onchange=()=>{
    choices.clear();const o=offers[select.selectedIndex-2];
    coef.value=o?String(Number(o.coefficient)).replace(".",","):initial;
    calculate();
  };
  coef.oninput=margin.oninput=calculate;
  calculate();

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
