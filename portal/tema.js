(() => {
  const site = "vermittler.theme", lookup = site + ".lookup";
  const modes = ["escuro", "claro", "azul"];
  let inLookup = location.pathname === "/consulta/" || ["#consulta-siape","#consulta-clientes"].includes(location.hash);
  const prefs = {};
  function read() {
    for (const key of [site, lookup]) {
      try {
        const value = localStorage.getItem(key);
        prefs[key] = modes.includes(value) ? value : "";
      } catch {}
    }
  }
  function save(key, value) {
    prefs[key] = value;
    try { localStorage.setItem(key, value); } catch {}
    apply();
  }
  function apply() {
    const global = prefs[site] || "escuro";
    const mode = (inLookup && prefs[lookup]) || global;
    document.documentElement.dataset.theme = mode;
    const brand = {escuro:"/rubi.svg", claro:"/portal/rubi-claro.svg", azul:"/portal/azul.svg"}[mode];
    for (const el of document.querySelectorAll('img[src="/rubi.svg"],img[src="/portal/rubi-claro.svg"],img[src="/portal/azul.svg"],link[rel="icon"]')) {
      el.setAttribute(el.tagName === "IMG" ? "src" : "href", brand);
    }
    for (const [id, key] of [["siteTheme", site], ["lookupTheme", lookup]]) {
      const select = document.getElementById(id);
      if (!select) continue;
      select.value = key === site ? global : prefs[key] || "";
      select.onchange = () => save(key, select.value);
    }
    for (const el of document.querySelectorAll("[data-theme-toggle]")) {
      const local = !!el.closest("#lookupView");
      const next = mode === "claro" ? "escuro" : "claro";
      el.textContent = next === "claro" ? "☀  Tema claro" : "☾  Tema escuro";
      el.title = local ? "Alterar apenas a consulta" : "Alterar tema do site";
      el.onclick = () => save(local ? lookup : site, local && next === global ? "" : next);
    }
  }
  window.applyAppearance = active => { inLookup = active; apply(); };
  window.addEventListener("storage", e => {
    if (!e.key || [site,lookup].includes(e.key)) { read(); apply(); }
  });
  read();
  apply();
  document.addEventListener("DOMContentLoaded", apply);
})();
