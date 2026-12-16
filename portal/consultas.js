function lookupPanel(container,identity,request=false){
  const box=node("section",null,"lookup-result");
  container.replaceChildren(box);
  const title=node("div",null,"panel-heading"),state=node("span","Consultando…"),content=node("div");
  title.append(node("h3","Eli Promotora"),state);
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
      const errors={login:"Agente aguardando login",timeout:"Tempo de espera esgotado",mismatch:"CPF divergente. Dados descartados.",layout:"Formato da página não reconhecido",not_found:"Cliente não encontrado"};
      state.textContent=errors[r.error]||messages[r.state];
      if(r.state==="waiting"&&!r.error && r.availability!=="ready")
        state.textContent+=r.availability==="login"?" · Aguardando login na Eli":" · Servidor offline";
      const waiting=["waiting","running"].includes(r.state);
      content.replaceChildren();
      if(r.result)renderLookup(content,r.result,r.updated,r.state!=="done");
      retry.hidden=waiting||r.state==="unavailable"||profile?.permissions?.manage===false;
      retry.textContent=r.state==="idle"?"Consultar CPF":"Consultar novamente";
      if(waiting)setTimeout(()=>load(false),document.hidden?30000:5000);
    }catch(e){state.textContent=e.message;retry.hidden=false;}
    finally{loading=false;}
  }
  load(request);
}

function renderLookup(root,data,at,previous){
  root.append(node("strong",data.name),node("p",(previous?"Último resultado disponível · ":"Atualizado em ")+new Date(at).toLocaleString("pt-BR")));
  const info=node("dl",null,"eli-grid");
  for(const [key,label] of Object.entries({reg:"Matrícula",org:"Órgão",city:"Cidade",status:"Situação",gross:"Valor bruto",free:"Líquida facultativa",card:"Líquida cartão",benefitCard:"Cartão benefício"})){
    if(!data[key])continue;
    const pair=node("div");
    pair.append(node("dt",label),node("dd",data[key]));
    info.append(pair);
  }
  root.append(info);
  const details=node("details");
  details.append(node("summary","Contratos da Eli ("+data.contracts.length+")"));
  const brl=v=>/^\d+(\.\d+)?$/.test(v)?money(Number(v)):"—";
  for(const c of data.contracts){
    const row=node("article");
    const valid=c.total&&c.remaining&&Number.isInteger(+c.total)&&Number.isInteger(+c.remaining)&&+c.total>0&&+c.remaining>=0&&+c.remaining<=+c.total;
    row.append(node("strong","Banco "+(c.bank||"—")+" · "+brl(c.amount)+" por parcela"),
      node("p","Contrato "+(c.number||"—")+" · "+(c.status||"Situação indisponível")),
      node("p",valid?(+c.total-Number(c.remaining))+"/"+c.total+" pagas · "+c.remaining+" restantes":"Prazo a conferir · restantes informadas "+(c.remaining||"—")),
      node("small","Quitação informada "+brl(c.settlement)+" · Taxa "+(c.rate||"—")));
    details.append(row);
  }
  root.append(details);
}

document.getElementById("lookupForm").onsubmit=e=>{
  e.preventDefault();
  const cpf=el("lookupCpf").value.replace(/\D/g,"");
  if(cpf.length!==11){el("lookupOutput").textContent="Informe os 11 dígitos do CPF.";return;}
  lookupPanel(el("lookupOutput"),{cpf},true);
};
window.addEventListener("workspace-logout",()=>{
  el("lookupForm").reset();el("lookupOutput").replaceChildren();
});
