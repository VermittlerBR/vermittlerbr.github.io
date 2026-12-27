function agentSetup(){
  const select=el("agentCompany"),old=select.value;
  select.replaceChildren(...report.companies.map(c=>new Option(c.name,c.id)));
  if(report.companies.some(c=>c.id===old))select.value=old;
  if(!el("adminAgents").hidden)loadAgents();
}
let agentsLoading=false;
async function loadAgents(){
  if(!adminToken||!report||agentsLoading)return;
  agentsLoading=true;
  try{
    const {agents,queues,logos=[]}=await withSkeleton(el("agentList"),post("admin/agents"));
    const area=el("agentList");
    area.replaceChildren();
    if(el("logoCatalog")?.dataset.count!==String(logos.length)){
      const catalog=node("details",null,"panel");
      catalog.append(node("summary","Logos dos bancos · "+logos.length));
      const list=node("div",null,"logo-list"),filter=node("input");
      filter.placeholder="Buscar banco ou código";
      filter.setAttribute("aria-label",filter.placeholder);
      function draw(){
        list.replaceChildren();
        for(const {path,first_seen} of logos){
          if(!path.toLowerCase().includes(filter.value.toLowerCase().trim()))continue;
          const link=node("a",path);
          link.href="https://sistema.consigbr.com/logo-bancos/"+path;
          link.target="_blank";link.rel="noopener noreferrer";
          list.append(link,node("small",new Date(first_seen).toLocaleDateString("pt-BR")));
        }
        if(!list.children.length)list.append(node("p","Nenhuma logo encontrada.", "empty-note"));
      }
      filter.oninput=draw;
      draw();
      const sync=node("button","Importar novos logos","secondary");
      sync.type="button";
      const result=node("output");
      result.setAttribute("aria-live","polite");
      sync.onclick=async()=>{
        sync.disabled=true;
        result.textContent="";
        let after="",count=0;
        const failed=[];
        try {
          do {
            const page=await post("admin/bank-logos",{after});
            after=page.next;
            count+=page.imported;
            failed.push(...page.failed);
          } while(after);
          result.textContent="Importados: "+count+(failed.length?" · Falhas: "+failed.join(", "):"");
        } catch(e){result.textContent=e.message;}
        finally{sync.disabled=false;}
      };
      catalog.append(sync,result,filter,list);
      area.before(catalog);
      const old=el("logoCatalog");
      if(old){catalog.open=old.open;filter.value=old.querySelector("input").value;draw();old.remove();}
      catalog.id="logoCatalog";
      catalog.dataset.count=String(logos.length);
    }
    for(const company of report.companies){
      const q=queues.filter(x=>x.tenant===company.id);
      const count=(state,priority)=>q.filter(x=>x.state===state&&(priority===undefined||x.priority===priority)).reduce((a,x)=>a+x.n,0);
      const group=node("section",null,"panel");
      group.append(node("h2",company.name),node("p",count("waiting",1)+" automáticas · "+count("waiting",0)+" manuais · "+count("running")+" em andamento · "+count("failed")+" falhas"));
      const machines=agents.filter(a=>a.tenant===company.id);
      if(!machines.length)group.append(node("p","Nenhum agente vinculado.", "empty-note"));
      for(const a of machines){
        const card=node("article",null,"agent-row");
        const label=!a.active?"Pausado":Date.now()-a.seen>60000?"Offline":a.running?"Consultando":a.state==="ready"?"Online":"Aguardando login";
        const toggle=node("button",a.active?"Pausar":"Ativar","secondary");
        toggle.onclick=async()=>{try{await post("admin/agents",{id:a.id,active:!a.active});await loadAgents();}catch(e){statusText(e.message)}};
        card.append(node("strong",a.name+" · "+label),node("p",a.seen?"Último contato "+new Date(a.seen).toLocaleString("pt-BR")+" · CPU "+a.cpu+"% · RAM da máquina "+a.ram+" MiB":"Sem contato"),
          node("p",a.done+(a.done===1?" concluída":" concluídas")+" · "+a.errors+(a.errors===1?" erro":" erros")+" · Tempo médio "+(a.done?(a.elapsed/a.done/1000).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+" s":"—")),toggle);
        group.append(card);
      }
      area.append(group);
    }
  }catch(e){statusText(e.message)}finally{agentsLoading=false;}
}
el("agentForm").onsubmit=async e=>{
  e.preventDefault();
  const submit=e.submitter;submit.disabled=true;
  try{
    const {token}=await post("admin/agents",{operation:"register",tenant:el("agentCompany").value,name:el("agentName").value});
    const panel=node("div"),key=node("input");key.readOnly=true;key.value=token;
    key.onclick=()=>key.select();
    panel.append(node("p","Cole esta chave no instalador do agente. Ela será exibida uma única vez."),key);
    openPanel("Vincular servidor",panel);
    el("agentName").value="";
    await loadAgents();
  }catch(e){statusText(e.message)}finally{submit.disabled=false;}
};
document.querySelector('[data-view="adminAgents"]').addEventListener("click",()=>loadAgents());
setInterval(()=>{if(!document.hidden&&!el("adminAgents").hidden)loadAgents()},15000);
window.addEventListener("admin-session",()=>{el("logoCatalog")?.remove();el("agentList").replaceChildren();el("agentCompany").replaceChildren();});
