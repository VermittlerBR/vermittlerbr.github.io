const el = (id) => document.getElementById(id);
const statusText = (message) => {
  el("status").textContent = message;
};
let adminToken;
async function post(path, data) {
  const response = await fetch(window.API_ORIGIN + "/api/" + path, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(adminToken ? { Authorization: "Bearer " + adminToken } : {}),
    },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) {
    if (adminToken && response.status === 401) adminView(null);
    throw Error(result.error);
  }
  return result;
}
function form(id, handle) {
  const f = el(id);
  if (!f) return;
  f.onsubmit = async (event) => {
    event.preventDefault();
    const button = f.querySelector("button");
    button.disabled = true;
    try {
      await handle(Object.fromEntries(new FormData(f)));
      f.reset();
    } catch (e) {
      statusText(e.message);
    } finally {
      button.disabled = false;
    }
  };
}
function adminView(token) {
  adminToken = token;
  el("secondFactor").hidden = true;
  el("admin").hidden = !!token;
  el("links").hidden = !token;
  el("logout").hidden = !token;
  el("entry").classList.toggle("signed-in", !!token);
  window.dispatchEvent(new Event("admin-session"));
  el("result").hidden = true;
  el("url").value = "";
}
if (el("admin")) {
  let challenge;
  el("restart").onclick = () => {
    challenge = null;
    adminView(null);
    statusText("");
  };
  form("admin", async (data) => {
    challenge = (await post("admin/login", data)).challenge;
    el("admin").hidden = true;
    el("secondFactor").hidden = false;
    el("secondFactor").elements.code.focus();
    statusText("Enviamos um código válido por cinco minutos.");
  });
  form("secondFactor", async (data) => {
    adminView(
      (await post("admin/verify", { challenge, code: data.code })).token,
    );
    challenge = null;
    statusText("");
  });
  el("issue").onclick = async (event) => {
    event.target.disabled = true;
    try {
      el("url").value = (await post("admin/invites", {})).url;
      el("result").hidden = false;
      statusText("");
    } catch (e) {
      statusText(e.message);
    } finally {
      event.target.disabled = false;
    }
  };
  el("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(el("url").value);
      statusText("Link copiado.");
    } catch {
      el("url").select();
      statusText("Copie o link selecionado.");
    }
  };
  el("logout").onclick = async () => {
    try {
      await post("admin/logout", {});
    } finally {
      adminView(null);
      statusText("");
    }
  };
}
if (el("owner")) {
  const invite = location.hash.slice(1);
  if (invite)
    post("invite/check", { invite })
      .then(() => {
        el("owner").hidden = false;
      })
      .catch((e) => statusText(e.message));
  else statusText("Abra o link de convite enviado pelo administrador.");
  form("owner", async (data) => {
    await post("owner", { ...data, invite });
    el("owner").hidden = true;
    history.replaceState(null, "", location.pathname);
    statusText("Conta criada. Volte ao login para entrar.");
  });
}
function showReset() {
  el("resetStep").open = true;
  el("reset").elements.code.focus();
}
if (el("reset") && location.hash === "#codigo") showReset();
form("forgot", async (data) => {
  await post("forgot", data);
  showReset();
  statusText("Se houver uma conta, você receberá um código válido por 15 minutos. Cole o código inteiro para continuar.");
});
form("reset", async (data) => {
  await post("reset", {...data, code: data.code.trim()});
  el("resetStep").open = false;
  statusText("Senha atualizada. Volte ao login para entrar.");
});
