// Configurações da empresa e seleção de destinos do leitor de PDFs.
function renderPortability(data, target, message="") {
  const panel=el("portability");
  panel.replaceChildren();
  panel.hidden=!data;
  if(!data)return;
  const owner=!!data.people;
  const scope=node("select"), form=node("form"), list=node("div",null,"rule-list");
  const notice=node("p",null,"rule-warning"), result=node("p",message);
  result.setAttribute("role","status");
  notice.setAttribute("role","status");
  panel.append(node("h2","Portabilidade no leitor de PDFs"));
  if(owner){
    scope.add(new Option("Padrão da empresa","company"));
    for(const person of data.people)
      scope.add(new Option(person.name+" · "+person.login,person.id));
    scope.value=target||"company";
    const label=node("label","Configurar bancos para");
    label.append(scope);
    panel.append(label);
  }else panel.append(node("p","Marque os bancos com que você trabalha. Os coeficientes são definidos pela empresa."));
  panel.append(form,result);
  function draw(){
    form.replaceChildren();
    list.replaceChildren();
    const company=owner&&scope.value==="company";
    const uid=owner?scope.value:data.uid;
    const active=company?data.company:owner?data.people.find(p=>p.id===uid).active:data.active;
    const checked=()=>Array.from(list.children).filter(row=>row.querySelector("input").checked);
    function warn(){
      const selected=checked().map(row=>row.dataset.code);
      notice.textContent=!company&&(data.company.length!==selected.length||selected.some(c=>!data.company.includes(c)))
        ?"Fora de sincronização com a empresa. A seleção de bancos é diferente do padrão.":"";
      notice.hidden=!notice.textContent;
    }
    function add(rule){
      const row=node("fieldset"), enabled=node("input"), title=node("label",null,"rule-toggle");
      row.dataset.code=rule.code||"";
      enabled.type="checkbox";
      enabled.checked=active.includes(rule.code);
      enabled.onchange=warn;
      title.append(enabled,document.createTextNode(company?"Trabalhar com este banco":rule.name+" · "+rule.code));
      row.append(title);
      if(company){
        const fields=node("div",null,"rule-fields");
        function field(key,label,value,example,pattern){
          const wrap=node("label",label), input=node("input");
          input.name=key;
          input.required=true;
          input.placeholder=example;
          input.value=value??"";
          if(pattern)input.pattern=pattern;
          input.maxLength=key==="sources"?2000:80;
          wrap.append(input);
          fields.append(wrap);
        }
        field("name","Banco de destino",rule.name,"PAN");
        field("code","Código do destino",rule.code,"623","[0-9]{3,4}");
        field("coefficient","Coeficiente",rule.coefficient?.replace(".",","),"0,0185","[01]([.,][0-9]{1,12})?");
        field("sources","Códigos de origem aceitos",rule.sources?.join(", "),"001, 104, 237");
        field("minPaid","Mínimo de parcelas pagas",rule.minPaid,"13","[0-9]+");
        field("minCents","Parcela mínima (R$)",rule.minCents==null?"":(rule.minCents/100).toFixed(2).replace(".",","),"30,00","[0-9]+([.,][0-9]{1,2})?");
        const remove=button("Remover destino",()=>row.remove());
        remove.className="secondary";
        row.append(fields,remove);
      }else{
        row.append(node("small","Coeficiente "+rule.coefficient.replace(".",",")+" · Origens "+rule.sources.join(", ")+
          " · A partir de "+rule.minPaid+" parcelas pagas e "+money(rule.minCents/100)+" por parcela"));
      }
      list.append(row);
    }
    if(company)form.append(node("p","Cada destino aceita os bancos de origem indicados. Separe os códigos por vírgulas. Mudar os destinos marcados redefine a seleção de toda a equipe."));
    form.append(list,notice);
    data.rules.forEach(add);
    warn();
    if(!company&&!data.rules.length){
      form.append(node("p","A empresa ainda não cadastrou bancos."));
      return;
    }
    const actions=node("div",null,"actions");
    if(company){
      const more=button("Adicionar destino",()=>{add({});list.lastChild.querySelector('[name=name]').focus();});
      more.className="secondary";
      actions.append(more);
    }
    const save=node("button",company?"Salvar regras":"Salvar seleção");
    save.type="submit";
    actions.append(save);
    form.append(actions);
    form.onsubmit=async event=>{
      event.preventDefault();
      const read=(row,key)=>row.querySelector('[name="'+key+'"]').value.trim();
      const payload={revision:data.revision,action:company?"company":"selection",
        active:checked().map(row=>company?read(row,"code"):row.dataset.code)};
      if(company)payload.rules=Array.from(list.children,row=>({
        name:read(row,"name"),code:read(row,"code"),sources:read(row,"sources").split(/[,;\s]+/),
        coefficient:read(row,"coefficient").replace(",","."),
        minPaid:Number(read(row,"minPaid")),minCents:Math.round(Number(read(row,"minCents").replace(",","."))*100)
      }));
      else payload.uid=uid;
      save.disabled=scope.disabled=true;
      try{
        const next=await api("portability",payload);
        if(form.isConnected)renderPortability(next,uid,"Configuração salva.");
      }catch(error){result.textContent=error.message;}
      finally{save.disabled=scope.disabled=false;}
    };
  }
  scope.onchange=()=>{result.textContent="";draw();};
  draw();
}
