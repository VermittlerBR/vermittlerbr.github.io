const el = (id) => document.getElementById(id);
const statusText = (message) => {
  if (typeof panelNotice === "function") panelNotice(message);
  else el("status").textContent = message;
};
let adminToken;
const adminKey = "consignacoes.admin";

async function post(path, data) {
  const started = adminToken;
  const response = await fetch(window.API_ORIGIN + "/api/" + path, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(adminToken ? { Authorization: "Bearer " + adminToken } : {}),
    },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (started !== adminToken) throw Error("Sessão alterada.");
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
    const button = event.submitter || f.querySelector("button");
    if (button.disabled) return;
    statusText("");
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
  closePanel();
  adminToken = token;
  try {
    if (token) sessionStorage.setItem(adminKey, token);
    else sessionStorage.removeItem(adminKey);
  } catch { /* Aba sem armazenamento persistente. */ }
  el("entry").hidden = false;
  el("adminTitle").textContent = "Entrar na administração";
  el("adminInstruction").textContent =
    "Use suas credenciais e confirme o código enviado por e-mail.";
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
    el("secondFactor").reset();
    adminView(null);
    el("admin").elements.login.focus();
    statusText("");
  };
  form("admin", async (data) => {
    challenge = (await post("admin/login", data)).challenge;
    el("admin").hidden = true;
    el("secondFactor").hidden = false;
    el("adminTitle").textContent = "Confirmar acesso";
    el("adminInstruction").textContent =
      "Digite o código de oito dígitos enviado ao e-mail do administrador.";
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
      statusText("");
    } catch (error) {
      statusText(error.message);
    } finally {
      adminView(null);
    }
  };
}
if (el("owner")) {
  const invite = location.hash.slice(1);
  let kind;
  async function prepareLogo(file) {
    if (!file?.size) return null;
    if (
      file.size > 8e6 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    )
      throw Error("Escolha uma logo PNG, JPEG ou WebP de até 8 MB.");
    const image = await createImageBitmap(file);
    try {
      const canvas = document.createElement("canvas"),
        scale = Math.min(1, 320 / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.82);
    } finally {
      image.close();
    }
  }
  el("owner").elements.logo.onchange = async (event) => {
    const preview = el("logoPreview");
    preview.hidden = true;
    try {
      const src = await prepareLogo(event.target.files[0]);
      if (src) {
        preview.src = src;
        preview.hidden = false;
      }
      statusText("");
    } catch (error) {
      statusText(error.message);
    }
  };
  if (invite)
    post("invite/check", { invite })
      .then((info) => {
        kind = info.kind;
        const employee = kind === "employee";
        el("companyFields").disabled = el("companyFields").hidden = employee;
        el("registerTitle").textContent = employee
          ? "Entrar para a equipe"
          : "Cadastrar empresa";
        el("accountName").textContent = employee
          ? "Seu nome"
          : "Nome do dono da empresa";
        el("inviteContext").textContent = employee
          ? info.company +
            " · " +
            (info.role === "vendedor" ? "Atendente" : "Operacional")
          : "Preencha os dados da empresa e da conta de acesso.";
        el("owner").hidden = false;
      })
      .catch((e) => statusText(e.message));
  else statusText("Abra o link de convite enviado pelo administrador.");
  form("owner", async (data) => {
    await post("owner", {
      ...data,
      logo: kind === "owner" ? await prepareLogo(data.logo) : null,
      invite,
    });
    el("owner").hidden = true;
    history.replaceState(null, "", location.pathname);
    statusText("Conta criada. Volte ao login para entrar.");
  });
}
function showReset() {
  openPanel("Redefinir senha", el("resetStep"), el("useResetCode"));
  el("reset").elements.code.focus();
}
if (el("useResetCode")) el("useResetCode").onclick = showReset;
if (el("reset") && location.hash === "#codigo") showReset();
form("forgot", async (data) => {
  await post("forgot", data);
  showReset();
  statusText(
    "Se houver uma conta, você receberá um código válido por 15 minutos. Cole o código inteiro para continuar.",
  );
});
form("reset", async (data) => {
  await post("reset", { ...data, code: data.code.trim() });
  closePanel();
  statusText("Senha atualizada. Volte ao login para entrar.");
});
