let copyTimer;
function copyNotice(text){
  const notice=el("copyNotice");
  clearTimeout(copyTimer);
  notice.textContent=text;
  notice.hidden=false;
  copyTimer=setTimeout(()=>{notice.hidden=true;notice.textContent="";},2600);
}
async function copyLookup(value){
  try{
    await navigator.clipboard.writeText(String(value));
    copyNotice("Copiado com sucesso!");
    return true;
  }catch{
    copyNotice("Não foi possível copiar. Selecione o texto e copie manualmente.");
    return false;
  }
}

function lookupPanel(container,identity,request=false,onResult=null){
  const box=node("section",null,"lookup-result");
  container.replaceChildren(box);
  const title=node("div",null,"panel-heading"),state=node("span","Consultando…"),content=node("div");
  title.append(node("h3","SIAPE · Eli Promotora"),state);
  const retry=button("Consultar novamente",()=>load(true));
  retry.className="secondary";retry.hidden=true;
  box.append(title,content,retry);
  if(!identity.doc)content.append(pendingLayout("lookup"));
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
      const errors={ambiguous:"Mais de uma ficha encontrada. Consulte pelo CPF.",no_siape:"Nenhum vínculo SIAPE disponível para este CPF.",login:"Agente aguardando login",timeout:"Tempo de espera esgotado",mismatch:"Não foi possível confirmar a ficha com o dado informado. Confira a busca ou use o CPF.",layout:"Formato da página não reconhecido",not_found:"Cliente não encontrado"};
      state.textContent=errors[r.error]||messages[r.state];
      if(r.state==="waiting"&&!r.error && r.availability!=="ready")
        state.textContent+=r.availability==="login"?" · Aguardando login na Eli":" · Servidor offline";
      const waiting=["waiting","running"].includes(r.state);
      if(!waiting||r.result)content.replaceChildren();
      else if(!identity.doc&&!content.childElementCount)content.append(pendingLayout("lookup"));
      onResult?.(r.result?.scheme==="SIAPE" ? r.result : null);
      if(r.result?.scheme==="SIAPE")renderLookup(content,r.result,r.updated,r.state!=="done",!!identity.doc,new Set(r.preferredBanks));
      if(r.expiresAt)state.textContent+=" · Válida até "+new Date(r.expiresAt).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});
      retry.hidden=!!r.expiresAt||waiting||r.state==="unavailable"||profile?.permissions?.manage===false;
      retry.textContent=r.state==="idle"?"Consultar CPF":"Consultar novamente";
      if(waiting){
        const active=r.state==="running"||r.availability==="ready";
        const delay=active&&Date.now()-startedAt<20000?(r.state==="running"?2000:3000):5000;
        setTimeout(()=>load(false),document.hidden?30000:delay);
      }
    }catch(e){content.querySelector(".pending-layout")?.remove();state.textContent=e.message;retry.hidden=false;}
    finally{loading=false;}
  }
  load(request);
}

function renderLookup(root,d,at,previous,compact=false,preferred=new Set()){
  const show=v=>v==null||v===""||/NaN|undefined/.test(String(v))?"—":String(v);
  const brl=v=>/^[-+]?\d+(\.\d+)?$/.test(v)?money(Number(v)):show(v);
  document.getElementById("bankHint")?.remove();
  const displayCpf=String(d.cpf).replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,"$1.$2.$3-$4");
  const stamp=(previous?"Último resultado disponível · ":"Atualizado em ")+new Date(at).toLocaleString("pt-BR");
  if(compact){
    root.append(node("strong",d.name),node("p",stamp),node("p","Matrícula "+show(d.reg)+" · "+show(d.org)),node("p","Líquida facultativa "+show(d.free)));
    root.append(button("Ver consulta de clientes",()=>{
      openLookupTab(d.cpf);
    }));
    return;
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
      if(/-\s*(R\$\s*)?\d/.test(String(value))&&String(value).includes("R$"))dd.classList.add("loss");
      if(copy){
        const action=button("",async()=>{
          await copyLookup(value);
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
    if(label==="Margem consignável"&&show(d.released)!=="—"){
      const reveal=button("Liberando "+money(0),()=>{
        const open=reveal.getAttribute("aria-pressed")!=="true";
        reveal.textContent=open?caption:"Liberando "+money(0);
        reveal.setAttribute("aria-pressed",String(open));
      });
      reveal.className="reveal-release";
      reveal.setAttribute("aria-pressed","false");
      card.lastElementChild.replaceChildren(reveal);
    }
    margins.append(card);
  }
  const phones=group("Telefones");
  for(const tel of d.phones||[]){
    const line=node("div",null,"si-phone");
    line.append(node("strong",tel.number),node("small",[tel.source,tel.quality].filter(Boolean).join(" · ")),button("Copiar",()=>copyLookup(tel.number)));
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
    const extra={"025":"025-alfa","254":"254-parana","465":/quero/i.test(value)?"465-queromaiscredito":"465-capitalconsig","1000":"1000-sabemi"};
    logo.alt="";
    logo.src="/portal/bancos/"+(extra[code]?extra[code]+".png":(bank?.key||"padrao")+".svg");
    const trigger=node("button",null,"bank-trigger");
    trigger.type="button";trigger.setAttribute("aria-label",value);
    if(["daycoval","ifood","banpara","artta","paycash"].includes(bank?.key))trigger.classList.add("on-dark");
    trigger.append(logo);
    function hide(){document.getElementById("bankHint")?.remove();}
    function reveal(){
      hide();
      const tip=node("div",value,"bank-hint");
      tip.id="bankHint";tip.setAttribute("role","tooltip");
      document.body.append(tip);
      const pos=trigger.getBoundingClientRect();
      tip.style.left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,pos.left))+"px";
      tip.style.top=(pos.top>tip.offsetHeight+8?pos.top-tip.offsetHeight-7:pos.bottom+7)+"px";
    }
    trigger.onmouseenter=trigger.onfocus=trigger.onclick=reveal;
    trigger.onmouseleave=trigger.onblur=hide;
    trigger.onkeydown=e=>{if(e.key==="Escape")hide()};
    td.append(trigger);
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
  const contracts=d.contracts.filter(c=>!inactive(c)).map(c=>({...c}));
  const excluded=[...(d.excluded||[]),...d.contracts.filter(inactive).map(c=>({
    bank:c.bankName||c.bank,number:c.number,amount:brl(c.amount),reason:c.status
  }))];
  function signed(cell,amount){
    cell.textContent=Number.isFinite(amount)?money(amount):"—";
    cell.classList.toggle("gain",amount>0);
    cell.classList.toggle("loss",amount<0);
  }
  function contractBank(td,c){
    bankCell(td,c.bankName||c.bank||"Banco não identificado");
    td.append(node("span",show(c.number)));
    if(c.number){
      const copy=button("",()=>copyLookup(c.number));
      copy.className="si-copy";copy.setAttribute("aria-label","Copiar contrato "+c.number);td.append(copy);
    }
  }
  const box=group("Contratos"),bar=node("div",null,"refin-bar");
  box.classList.add("contract-editor");
  bar.append(box.firstChild);
  const restore=button("Restaurar",()=>renderLookup(root,d,at,previous,false,preferred));
  restore.className="secondary";
  bar.append(restore);
  function parameter(label,value,parent=bar){
    const currency=label==="Margem do Refin";
    const wrap=node("label",null,"refin-field"),input=node("input");
    input.inputMode="decimal";
    input.placeholder=" ";
    input.autocomplete="off";
    input.value=value;
    wrap.append(input,node("span",label,"refin-caption"));
    if(currency){
      const suffix=node("span","$","refin-unit");
      suffix.setAttribute("aria-hidden","true");
      wrap.append(suffix);
      const format=()=>{
        const amount=number(input.value);
        if(Number.isFinite(amount))input.value=money(amount).replace(/\s/g," ");
      };
      format();
      input.addEventListener("blur",()=>{
        const before=number(input.value);
        format();
        if(Number.isFinite(before)&&number(input.value)!==before)input.dispatchEvent(new Event("input"));
      });
      input.addEventListener("focus",()=>input.select());
    }
    parent.append(wrap);
    return input;
  }
  const added=parameter("Margem do Refin",(d.refinMargin||"0,00").replace(/R\$\s*/,""));
  const factor=parameter("Coeficiente do Refin",d.refinCoefficient||"");
  const columns=["Banco","Parcela","Parcelas restantes","Taxa estimada","Valor bruto","Quitação","Vl. liberado",""];
  const tableRefin=dataTable(columns,"Contratos"),refinScroll=node("div",null,"si-scroll");
  const all=node("input");all.type="checkbox";all.checked=false;all.setAttribute("aria-label","Incluir todos os contratos");
  tableRefin.tHead.rows[0].lastElementChild.append(all);
  const footer=tableRefin.createTFoot().insertRow();
  const sums=columns.map(()=>footer.insertCell());
  const fmt=v=>Number.isFinite(v)?v.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}):"";
  const rounded=v=>Math.round(v*100)/100;
  const entries=[];
  const info=node("small","","sim-info");
  function refresh(){
    const k=number(factor.value),m=number(added.value);
    const valid=k>0&&k<=1&&m>=0&&Number.isFinite(m);
    let chosen=0,totalAmount=0,totalTerm=0,totalGross=0,totalBalance=0,net=0,bad=false;
    for(const item of entries){
      const {c,inputs:i,tr,check,amountCell}=item;
      const amount=number(i.amount.value),term=number(c.total),remaining=number(i.remaining.value);
      const balance=number(i.balance.value),rate=number(i.rate.value),gross=number(i.gross.value);
      const validContract=amount>0&&Number.isInteger(remaining)&&remaining>=0&&
        (!term||Number.isInteger(term)&&term>=remaining)&&rate>=0&&balance>=0&&
        [amount,rate,balance].every(Number.isFinite);
      const validRow=validContract&&gross>=0&&Number.isFinite(gross);
      tr.classList.toggle("omitted",!check.checked);
      tr.classList.toggle("invalid-row",!validRow);
      signed(amountCell,check.checked?(validRow?rounded(gross-balance):NaN):0);
      amountCell.setAttribute("aria-pressed",String(check.checked));
      Object.assign(c,{amount,remaining,estimatedSettlement:balance,estimatedRate:rate,invalid:!validContract});
      if(!check.checked)continue;
      chosen++;
      if(!validRow){bad=true;continue;}
      totalAmount+=amount;totalBalance+=balance;totalGross+=gross;totalTerm+=remaining;net+=rounded(gross-balance);
    }
    all.indeterminate=chosen>0&&chosen<entries.length;all.checked=chosen===entries.length;
    sums[0].textContent=chosen+(chosen===1?" contrato":" contratos");
    sums[1].textContent=bad?"—":money(totalAmount);
    sums[2].textContent=bad?"—":totalTerm;
    sums[4].textContent=bad?"—":money(totalGross);
    sums[5].textContent=bad?"—":money(totalBalance);
    signed(sums[6],valid&&!bad?rounded(net+m/k):NaN);
    info.textContent=!valid?"Confira a margem e o coeficiente.":bad?"Confira os campos destacados. O prazo deve cobrir as parcelas restantes.":"Clique no valor liberado ou marque os contratos para simular.";
  }
  for(const c of contracts){
    const tr=tableRefin.tBodies[0].insertRow(),td=tr.insertCell();
    contractBank(td,c);
    const inputs={};
    function edit(key,initial,integer=false){
      const cell=tr.insertCell(),wrap=node("label",null,"pencil");
      const input=node("input");
      input.value=initial;input.inputMode=integer?"numeric":"decimal";input.dataset.field=key;
      input.setAttribute("aria-label",columns[cell.cellIndex]+" · "+(c.number||tr.rowIndex));
      input.onfocus=()=>input.select();
      input.onkeydown=e=>{if(e.key==="Enter")input.blur()};
      input.oninput=()=>{
        if(key==="amount")inputs.gross.value=fmt(number(inputs.amount.value)/number(factor.value));
        if(["rate","remaining","amount"].includes(key)){
          const rate=number(inputs.rate.value)/100,n=number(inputs.remaining.value),a=number(inputs.amount.value);
          if(rate>0&&Number.isInteger(n)&&n>=0&&a>0)inputs.balance.value=fmt(a*(1-(1+rate)**(-n))/rate);
          else if(rate===0)inputs.balance.value=initialBalance;
        }
        refresh();calculate();
      };
      input.onblur=()=>{if(!integer&&Number.isFinite(number(input.value)))input.value=fmt(number(input.value))+(key==="rate"?"%":"")};
      wrap.append(input);cell.append(wrap);inputs[key]=input;
    }
    const initialBalance=fmt(number(c.estimatedSettlement||c.settlement));
    edit("amount",fmt(number(c.amount)));
    if(!(number(c.total)>=number(c.remaining)&&number(c.total)>0))c.total="";
    edit("remaining",c.remaining??"",true);
    edit("rate",fmt(number(c.estimatedRate||c.rate||0))+"%");
    edit("gross",fmt(number(c.amount)/number(factor.value)));
    edit("balance",initialBalance);
    const amountCell=button("",()=>check.click()),check=node("input");
    amountCell.className="reveal-release";
    amountCell.setAttribute("aria-label","Alternar valor liberado do contrato "+(c.number||tr.rowIndex));
    tr.insertCell().append(amountCell);
    check.type="checkbox";check.checked=true;check.setAttribute("aria-label","Refinanciar contrato "+(c.number||tr.rowIndex));
    check.onchange=refresh;tr.insertCell().append(check);
    entries.push({c,tr,inputs,amountCell,check});
  }
  all.onchange=()=>{for(const item of entries)item.check.checked=all.checked;refresh()};
  added.oninput=refresh;
  factor.oninput=()=>{
    for(const {inputs} of entries)inputs.gross.value=fmt(number(inputs.amount.value)/number(factor.value));
    refresh();calculate();
  };
  refinScroll.append(tableRefin);
  box.append(bar,refinScroll,info);
  if(entries.length){root.append(box);refresh();}
  else root.append(node("p","Nenhum contrato ativo informado."));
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
  sim.classList.add("portability");
  const offers=d.offers||[];
  function number(v){
    if(typeof v==="number")return v;
    let s=String(v??"").replace(/R\$|\s|%/g,"");
    if(s.includes(","))s=s.replaceAll(".","").replace(",",".");
    return /^-?\d+(\.\d+)?$/.test(s)?Number(s):NaN;
  }
  const tables=[
    {label:"Simulação manual · Refinanciamento",value:""},
    {label:"Simulação manual · Redução",value:"reduce"},
    ...offers.map((offer,i)=>({label:offer.label,value:String(i),offer}))
  ];
  let current;
  const trigger=node("button",null,"bank-select"),caption=node("span");
  trigger.type="button";
  trigger.append(node("small","Tabela de Portabilidade"),caption);
  trigger.setAttribute("aria-haspopup","listbox");
  trigger.setAttribute("aria-expanded","false");
  const menu=node("div",null,"bank-menu"),search=node("input"),list=node("div",null,"bank-options");
  menu.popover="auto";
  trigger.popoverTargetElement=menu;
  search.autocomplete="off";
  search.setAttribute("aria-label","Pesquisar banco ou tabela");
  search.setAttribute("role","combobox");
  search.setAttribute("aria-autocomplete","list");
  search.setAttribute("aria-expanded","true");
  list.id="port-bank-options";
  list.setAttribute("role","listbox");
  list.setAttribute("aria-label","Tabela de Portabilidade");
  search.setAttribute("aria-controls",list.id);
  trigger.setAttribute("aria-controls",list.id);
  menu.append(search,list);
  const options=tables.map((table,index)=>{
    const option=node("div",table.label,"bank-option");
    option.id=list.id+"-"+index;
    option.setAttribute("role","option");
    option.onmousedown=e=>e.preventDefault();
    option.onclick=()=>{
      menu.hidePopover();
      trigger.focus({preventScroll:true});
      if(current!==table)choose(table);
    };
    list.append(option);
    return option;
  });
  let visible=[],active=-1;
  function highlight(index){
    visible[active]?.classList.remove("active");
    active=index;
    const item=visible[index];
    if(!item){search.removeAttribute("aria-activedescendant");return;}
    item.classList.add("active");
    search.setAttribute("aria-activedescendant",item.id);
    item.scrollIntoView({block:"nearest"});
  }
  function filter(){
    const term=norm(search.value.trim());
    highlight(-1);
    visible=options.filter((option,i)=>{
      option.hidden=!norm(tables[i].label).includes(term);
      return !option.hidden;
    });
    list.scrollTop=0;
    if(term&&visible.length)highlight(0);
  }
  search.oninput=filter;
  search.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==="Enter"){e.preventDefault();visible[active]?.click();}
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      e.preventDefault();
      if(visible.length)highlight(e.key==="ArrowDown"?(active+1)%visible.length:
        (active<=0?visible.length:active)-1);
    }
    if(e.key==="Tab")menu.hidePopover();
  };
  function positionMenu(){
    const r=trigger.getBoundingClientRect(),viewport=window.visualViewport;
    const top=viewport?.offsetTop||0,bottom=top+(viewport?.height||innerHeight);
    const below=bottom-r.bottom-10,above=r.top-top-10,up=below<410&&above>below;
    const width=Math.min(innerWidth-16,Math.max(296,r.width));
    Object.assign(menu.style,{width:width+"px",left:Math.max(8,Math.min(r.left,innerWidth-width-8))+"px",
      maxHeight:Math.min(410,Math.max(80,up?above:below))+"px",
      top:up?"auto":r.bottom+4+"px",bottom:up?innerHeight-r.top+4+"px":"auto"});
  }
  menu.ontoggle=()=>{
    const open=menu.matches(":popover-open");
    trigger.setAttribute("aria-expanded",String(open));
    for(const target of [window,window.visualViewport]){
      target?.[open?"addEventListener":"removeEventListener"]("resize",positionMenu);
      target?.[open?"addEventListener":"removeEventListener"]("scroll",positionMenu,true);
    }
    if(open){
      search.value="";
      filter();
      menu.style.height="auto";
      positionMenu();
      // Evita deslocar a busca quando a lista abre acima e o filtro encurta o conteúdo.
      menu.style.height=menu.offsetHeight+"px";
      search.focus({preventScroll:true});
    }
  };
  const margin=parameter("Margem do Refin",d.refinMargin||"0,00",controls);
  const coef=parameter("Coeficiente do Refin",d.refinCoefficient||"",controls);
  const summary=node("tfoot",null,"si-summary"),output=node("div");
  summary.setAttribute("aria-live","polite");
  sim.append(output,controls);
  root.append(sim);
  const initial=coef.value,choices=new Map();
  function describeBank(value,code){
    const label=String(value||"").trim();
    const id=label.match(/^\d{1,4}\b/)?.[0]||code;
    const bank=bankPatterns.find(b=>id&&b.code===String(id).padStart(3,"0"))||
      bankPatterns.find(b=>b.match.test(norm(label)));
    const name=label.replace(/^\d{1,4}\s*[-–]?\s*/,"").split(/\s+[-–]\s+/)[0]||bank?.name;
    return [id?String(id).padStart(3,"0"):bank?.code,name].filter(Boolean).join(" - ");
  }
  function proposal(chosen,total,offer,extra){
    const panel=node("div",null,"proposal");
    const form=node("div",null,"si-controls"),destination=node("input"),term=node("input");
    destination.placeholder="Código - Nome do banco";
    destination.value=describeBank(offer?.label);
    term.type="number";term.min="1";term.value=offer?.term||"";
    for(const [label,input] of [["Banco de destino",destination],["Prazo em meses",term]]){
      const wrap=node("label",label);wrap.append(input);form.append(wrap);
    }
    const preview=node("textarea"),status=node("small");
    preview.rows=13;preview.readOnly=true;preview.setAttribute("aria-label","Mensagem para WhatsApp");
    status.setAttribute("role","status");
    const copy=button("Copiar mensagem",async()=>{
      if(!preview.value)return;
      if(await copyLookup(preview.value))status.textContent="";
      else{preview.focus();preview.select();status.textContent="Texto selecionado. Use Ctrl+C ou Copiar.";}
    });
    const amount=money(total).replace(/\s/g," ");
    const list=chosen.map(r=>"Banco portado: "+describeBank(r.bank,r.contract.sourceBank||r.contract.bank)+"\nParcela: "+r.amount.replace(/\s/g," ")).join("\n\n");
    function compose(){
      const ready=destination.value.trim()&&Number.isInteger(+term.value)&&+term.value>0&&d.name;
      copy.disabled=!ready;preview.hidden=!ready;
      status.textContent=ready?"Confira os valores antes de copiar.":"Informe banco, prazo e nome do cliente para gerar a mensagem.";
      preview.value=ready?`📝${d.name}, conforme conversamos, segue sua simulação atualizada.

Conseguimos uma proposta de Portabilidade + Refinanciamento para o ${destination.value.trim()}, ${extra?"":"mantendo a mesma prestação "}em ${+term.value} meses conforme os contratos selecionados abaixo :

✨ Valor liberado de ${amount}

📌 Contratos portados:

Parcelas Portadas
${list}

${extra?"📌 A simulação inclui uma margem adicional de "+money(extra)+" por mês.":"✅ As parcelas permanecem com os mesmos valores, sem aumento."}
✅ Elas podem ser unificadas caso você tenha interesse!

✅ O valor ainda pode aumentar após a análise final do saldo devedor.
✅ Além disso, você pode ter reembolso das parcelas portadas, gerando ainda mais alívio financeiro.

👉 Com esses ${amount} em mãos, você já consegue resolver o que precisa agora${extra?"":", sem aumentar sua parcela"}.

▎ 👉Podemos avançar com a liberação desse valor para você?`:"";
    }
    destination.oninput=term.oninput=compose;
    form.append(copy);panel.append(form,preview,status);compose();
    return panel;
  }
  const share=node("div",null,"proposal-wrap");
  const header=node("div",null,"port-header refin-bar");
  const generate=button("Enviar proposta",()=>{});
  generate.className="proposal-action";
  generate.title="Gerar mensagem para WhatsApp";
  function bankKey(offer){
    const label=describeBank(offer?.label);
    return label.split(" - ")[0].match(/^\d{3,4}$/)?.[0]||norm(label).trim();
  }
  const star=button("",async()=>{
    const bank=bankKey(current.offer);
    if(!bank)return;
    const add=!preferred.has(bank);
    await api("lookups/preferred-bank",{bank,preferred:add});
    if(add)preferred.add(bank);else preferred.delete(bank);
    showPreference();
  });
  star.className="bank-favorite";
  function showPreference(){
    const bank=bankKey(current.offer),active=preferred.has(bank);
    star.hidden=!bank;
    star.textContent=active?"★":"☆";
    star.title=active?"Remover dos bancos preferidos":"Adicionar aos bancos preferidos";
    star.setAttribute("aria-label",star.title);
    star.setAttribute("aria-pressed",String(active));
  }
  const picker=node("div",null,"bank-picker");
  picker.append(trigger,menu,star);
  header.append(sim.querySelector("h3"),picker,generate);
  sim.prepend(header);
  sim.insertBefore(share,output);
  function* eligible(offer,k,reduce){
    for(const c of contracts){
      if(c.invalid)continue;
      const amount=number(c.amount),balance=number(c.estimatedSettlement??c.settlement);
      if(!(amount>0&&balance>=0))continue;
      const rate=number(c.estimatedRate??c.rate),paid=number(c.total)-number(c.remaining);
      const change=amount/k-balance,next=balance*k;
      if(offer){
        const out=(v,min,max)=>(+min>0&&!(v>=+min))||(+max>0&&!(v<=+max));
        if(!offer.banks.includes(Number(c.sourceBank||c.bank))||out(amount,offer.minAmount)||
          out(balance,offer.minBalance)||out(rate,offer.minRate,offer.maxRate)||
          out(paid,offer.minTerm,offer.maxTerm)||(!reduce&&change<+offer.minChange))continue;
      }
      yield {c,amount,balance,next,delta:rounded(reduce?amount-next:change)};
    }
  }
  function bestOffer(){
    let best=-1,highest=0,hasPreferred=false;
    offers.forEach((offer,index)=>{
      const k=number(offer.coefficient);
      if(offer.mode==="reduce"||!(k>0&&k<=1))return;
      let total=0;
      for(const {delta} of eligible(offer,k,false)){
        if(delta>0&&Number.isFinite(delta))total+=Math.round(delta*100);
      }
      const favorite=preferred.has(bankKey(offer));
      if(total>0 && (favorite&&!hasPreferred || favorite===hasPreferred&&total>highest)){
        highest=total;best=index;hasPreferred=favorite;
      }
    });
    return best;
  }
  function calculate(){
    share.replaceChildren();
    const offer=current.offer,reduce=(offer?.mode||current.value)==="reduce";
    generate.onclick=null;
    margin.disabled=reduce;
    coef.parentNode.querySelector(".refin-caption").textContent=reduce?"Coeficiente de redução":"Coeficiente do Refin";
    const k=number(coef.value),extra=reduce?0:number(margin.value);
    summary.replaceChildren();output.replaceChildren();
    if(!(k>0&&k<=1)||!Number.isFinite(extra)||extra<0){
      output.append(node("p","Informe um coeficiente maior que zero e até 1 e uma margem não negativa."));return;
    }
    const rows=Array.from(eligible(offer,k,reduce),({c,amount,balance,next,delta})=>({
      ...c,bank:c.bankName||c.bank,amount:money(amount),balance:money(balance),next:money(next),
      delta,contract:c,selected:choices.get(c)??true
    }));
    const cols=["Banco","Taxa estimada","Prazo","Parcela",...(reduce?["Nova parcela","Margem oriunda"]:[]),"Quitação",...(reduce?[]:["Troco"]),""];
    const t=dataTable(cols,"Simulação por contrato"),scroll=node("div",null,"si-scroll");
    const includeAll=node("input");
    includeAll.type="checkbox";
    includeAll.setAttribute("aria-label","Incluir todos na portabilidade");
    includeAll.disabled=!rows.length;
    t.tHead.rows[0].lastElementChild.append(includeAll);
    t.append(summary);
    scroll.append(t);output.append(scroll);
    function update(){
      const chosen=rows.filter(r=>r.selected);
      const bonus=rounded(extra/k);
      const sum=read=>rounded(chosen.reduce((sum,r)=>sum+read(r),0));
      const total=rounded(sum(r=>r.delta)+bonus);
      share.replaceChildren();
      includeAll.checked=!!rows.length&&chosen.length===rows.length;
      includeAll.indeterminate=!!chosen.length&&!includeAll.checked;
      for(const r of rows){
        r.check.checked=r.selected;
        signed(r.release,r.selected?r.delta:0);
        r.release.setAttribute("aria-pressed",String(r.selected));
      }
      generate.onclick=null;
      if(!reduce && chosen.length && total>0 && Number.isFinite(total)){
        generate.onclick=()=>{
          share.replaceChildren(proposal(chosen,total,offer,extra));
          share.querySelector("input").focus();
        };
      }
      summary.replaceChildren();
      const foot=summary.insertRow();
      const cells=cols.map(()=>foot.insertCell());
      function subtotal(column,label,value){
        const strong=node("strong",money(value));
        if(value<0)strong.className="loss";
        cells[cols.indexOf(column)].append(node("small",label),strong);
      }
      subtotal("Parcela","Parcela",sum(r=>number(r.contract.amount)));
      if(reduce)subtotal("Nova parcela","Nova parcela",sum(r=>number(r.next)));
      if(bonus)subtotal("Quitação","Liberado pela margem",bonus);
      subtotal(reduce?"Margem oriunda":"Troco",reduce?"Economia mensal":"Total liberado",total);
    }
    includeAll.onchange=()=>{
      for(const r of rows){r.selected=includeAll.checked;choices.set(r.contract,r.selected);}
      update();
    };
    if(!rows.length){
      const message=t.tBodies[0].insertRow().insertCell();
      message.colSpan=cols.length;message.className="no-offer";
      message.textContent="Nenhum contrato elegível para esta simulação.";
    }
    for(const r of rows){
      const tr=t.tBodies[0].insertRow(),check=node("input");
      const id=r.number||tr.rowIndex;
      check.type="checkbox";check.setAttribute("aria-label","Incluir contrato "+id);
      check.onchange=()=>{r.selected=check.checked;choices.set(r.contract,r.selected);update()};
      contractBank(tr.insertCell(),r.contract);
      tr.insertCell().textContent=fmt(number(r.estimatedRate??r.rate??0))+"%";
      const wrap=node("label",null,"pencil"),term=node("input");
      term.value=r.remaining;term.inputMode="numeric";term.dataset.field="remaining";
      term.setAttribute("aria-label","Prazo restante · "+id);
      term.onfocus=()=>term.select();
      term.onkeydown=e=>{if(e.key==="Enter")term.blur()};
      term.onchange=()=>{
        const source=entries.find(item=>item.c===r.contract).inputs.remaining;
        if(!/^\d+$/.test(term.value)||(+r.total>0&&+term.value>+r.total)){
          term.value=source.value;
          panelNotice("Confira o prazo restante do contrato.");
          return;
        }
        source.value=term.value;
        source.dispatchEvent(new Event("input"));
      };
      wrap.append(term);tr.insertCell().append(wrap);
      tr.insertCell().textContent=r.amount;
      if(reduce)tr.insertCell().textContent=r.next;
      const release=button("",()=>check.click());
      release.className="reveal-release";
      release.setAttribute("aria-label","Alternar simulação do contrato "+id);
      if(reduce)tr.insertCell().append(release);
      tr.insertCell().textContent=r.balance;
      if(!reduce)tr.insertCell().append(release);
      tr.insertCell().append(check);
      Object.assign(r,{release,check});
    }
    update();
  }
  function choose(table){
    current=table;
    trigger.value=table.value;
    caption.textContent=table.label;
    options.forEach((option,i)=>option.setAttribute("aria-selected",String(tables[i]===table)));
    showPreference();
    choices.clear();const o=current.offer;
    coef.value=o?String(number(o.coefficient)).replace(".",","):initial;
    calculate();
  }
  coef.oninput=margin.oninput=calculate;
  const best=bestOffer();
  choose(tables[best<0?0:best+2]);

}
function configureSearch(){
  const input=el("lookupCpf"),type=el("lookupType");
  input.setAttribute("aria-label",type.selectedOptions[0].text);
  input.placeholder="Buscar Cliente";
  input.value="";
  ++lookupRevision;
}
let lookupRevision=0;
async function restoreLastLookup(saved){
  const revision=++lookupRevision, out=el("lookupOutput");
  out.textContent="Recuperando última consulta…";
  try {
    const {identifier}=saved || await api("lookups/last");
    if(revision!==lookupRevision || activeView!=="lookupView")return;
    if(!identifier){out.textContent="Pesquise por CPF, telefone ou matrícula para abrir a ficha.";return;}
    const [type,value]=identifier.includes(":")?identifier.split(":"):["cpf",identifier];
    el("lookupType").value=type;
    configureSearch();
    el("lookupCpf").value=type==="cpf"?value.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,"$1.$2.$3-$4"):value;
    lookupPanel(out,type==="cpf"?{cpf:value,restore:true}:{type,value,restore:true},true);
  } catch(error){if(revision===lookupRevision)out.textContent=error.message;}
}
document.getElementById("lookupCpf").oninput=()=>{
  ++lookupRevision;
  const out=el("lookupOutput");
  if(!out.childElementCount)out.textContent="";
};
document.getElementById("lookupType").onchange=()=>{configureSearch();el("lookupCpf").focus()};
document.getElementById("lookupForm").onreset=()=>{++lookupRevision;el("lookupOutput").replaceChildren();queueMicrotask(configureSearch);};
document.getElementById("lookupForm").onsubmit=e=>{
  e.preventDefault();
  const type=el("lookupType").value,input=el("lookupCpf"),out=el("lookupOutput");
  let value;
  try{value=normalizeSearch(type,input.value);}
  catch(error){out.textContent=error.message;input.focus();return;}
  if(type==="telefone")input.value=value.replace(/^(\d{2})(\d{5})(\d{4})$/,"($1) $2-$3");
  ++lookupRevision;
  lookupPanel(out,type==="cpf"?{cpf:value}:{type,value},true);
};
window.addEventListener("workspace-logout",()=>{
  el("lookupForm").reset();el("lookupOutput").replaceChildren();
});

window.addEventListener("scroll",()=>document.getElementById("bankHint")?.remove(),true);
