// O mesmo painel serve formulários existentes e consultas criadas ao abrir uma ficha.
// Preserve os dados anteriores durante atualizações e descarte apenas o indicador desta chamada.
async function withSkeleton(area, request) {
  if (area.childElementCount) return request;
  const id = Symbol();
  area.loadingId = id;
  area.classList.add("skeleton");
  area.setAttribute("aria-busy","true");
  try { return await request; }
  finally {
    if (area.loadingId === id) {
      area.classList.remove("skeleton");
      area.removeAttribute("aria-busy");
      delete area.loadingId;
    }
  }
}

function openPanel(title, content, trigger = document.activeElement) {
  closePanel();
  const dialog = document.createElement("dialog");
  dialog.className = "portal-dialog";
  dialog.setAttribute("aria-labelledby", "dialogTitle");
  const head = document.createElement("div");
  head.className = "dialog-head";
  const heading = document.createElement("h2");
  heading.id = "dialogTitle";
  heading.textContent = title;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "secondary dialog-close";
  close.setAttribute("aria-label", "Fechar janela");
  close.textContent = "×";
  close.onclick = () => dialog.close();
  const placeholder = document.createComment("conteúdo da janela");
  const hidden = content.hidden;
  if (content.parentNode) content.replaceWith(placeholder);
  content.hidden = false;
  head.append(heading, close);
  const body = document.createElement("div");
  body.className = "dialog-body";
  const status = document.createElement("p");
  status.className = "dialog-status";
  status.setAttribute("role", "status");
  body.append(content,status);
  dialog.append(head,body);
  document.body.append(dialog);
  const cleanup = () => {
    if (!dialog.isConnected) return;
    content.hidden = hidden;
    placeholder.replaceWith(content);
    dialog.remove();
    if (trigger?.isConnected && trigger.getClientRects().length && !document.querySelector("dialog[open]")) trigger.focus();
  };
  dialog.onclose = cleanup;
  dialog.restorePanel = cleanup;
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  };
  dialog.showModal();
  return dialog;
}
function closePanel() {
  const dialog = document.querySelector("dialog.portal-dialog");
  if (dialog) {dialog.close(); dialog.restorePanel();}
}
function panelNotice(message) {
  const target = document.querySelector("dialog[open] .dialog-status") || document.getElementById("status");
  target.textContent = message;
}
document.addEventListener("click", event => {
  const trigger = event.target.closest("[data-panel]");
  if (trigger) openPanel(trigger.dataset.title || trigger.textContent.trim(), document.getElementById(trigger.dataset.panel), trigger);
});
