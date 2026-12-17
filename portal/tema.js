(()=>{
  const setTheme=mode=>{
    const light=mode==="claro";
    document.documentElement.dataset.theme=light?"claro":"escuro";
    for(const el of document.querySelectorAll("[data-theme-toggle]")){
      el.textContent=light?"☾  Tema escuro":"☀  Tema claro";
      el.onclick=()=>{
        const next=light?"escuro":"claro";
        try{localStorage.setItem("vermittler.theme",next)}catch{}
        setTheme(next);
      };
    }
    for(const el of document.querySelectorAll('img[src$="rubi.svg"],img[src$="rubi-claro.svg"],link[rel="icon"]')){
      el[el.tagName==="IMG"?"src":"href"]=light?"/portal/rubi-claro.svg":"/rubi.svg";
    }
  };
  let theme="escuro";
  try{theme=localStorage.getItem("vermittler.theme")||theme}catch{}
  setTheme(theme);
  document.addEventListener("DOMContentLoaded",()=>setTheme(theme));
})();
