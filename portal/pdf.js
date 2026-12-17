export function pdfActions(doc, path, comparison) {
  const name =
    [doc.category, doc.data.nome || doc.label, doc.issued]
      .filter(Boolean)
      .join(" - ")
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
      .slice(0, 150) + ".pdf";
  async function original() {
    const current = session;
    const blob = await api(path + "pdf", null, true);
    if ((await blob.slice(0, 5).text()) !== "%PDF-")
      throw Error("O servidor não devolveu um PDF válido.");
    if (current !== session) throw Error("Sessão alterada.");
    return blob;
  }
  function save(blob) {
    const link = document.createElement("a");
    link.download = name;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  const download = button("Baixar PDF", async () => save(await original()));
  download.className = "secondary";
  async function mount() {
    const root = node("div", "", "reader");
    const message = node("p", "Buscando original…");
    message.setAttribute("role", "status");
    const paper=pendingLayout("pdf");
    root.append(message,paper);
    const dialog = comparison?.dialog || openPanel(name, root, read);
    if (comparison) comparison.panel.append(root);
    dialog.classList.add("pdf-reader");
    let task, rendering, observer;
    dialog.addEventListener("close", () => {
      observer?.disconnect();
      rendering?.cancel();
      task?.destroy();
    });
    try {
      const blob = await original();
      if (!dialog.open) return;
      const tools = node("div", "", "doc-actions");
      tools.append(button("Baixar PDF", () => save(blob)));
      root.prepend(tools);
      message.textContent = "Preparando leitura…";
      const lib = await import("./pdfjs/pdf.min.mjs");
      lib.GlobalWorkerOptions.workerSrc = "/portal/pdfjs/pdf.worker.min.mjs";
      const data = await blob.arrayBuffer();
      if (!dialog.open) return;
      task = lib.getDocument({
        data,
        standardFontDataUrl: "/portal/pdfjs/standard_fonts/",
        wasmUrl: "/portal/pdfjs/wasm/",
        cMapUrl: "/portal/pdfjs/cmaps/",
        cMapPacked: true,
      });
      const pdf = await task.promise;
      if (!dialog.open) return;
      paper.remove();
      const viewport = node("div", "", "page-scroll"),
        canvas = node("canvas");
      viewport.append(canvas);
      root.append(viewport);
      let index = 1,
        zoom = 1,
        revision = 0;
      function control(label, delta, step) {
        const item = node("button", label, "secondary");
        item.onclick = () => change(delta, step);
        return item;
      }
      const prev = control("Anterior", -1),
        next = control("Próxima", 1);
      const minus = control("−", 0, -0.25),
        plus = control("+", 0, 0.25);
      minus.setAttribute("aria-label", "Reduzir zoom");
      plus.setAttribute("aria-label", "Ampliar zoom");
      const count = node("span"),
        scale = node("span");
      tools.prepend(prev, count, next, minus, scale, plus);
      function change(delta, step = 0) {
        index += delta;
        zoom += step;
        viewport.scrollTo(0, 0);
        draw();
      }
      async function draw() {
        const id = ++revision;
        rendering?.cancel();
        prev.disabled = index === 1;
        next.disabled = index === pdf.numPages;
        minus.disabled = zoom <= 0.5;
        plus.disabled = zoom >= 3;
        count.textContent = index + " / " + pdf.numPages;
        scale.textContent = Math.round(zoom * 100) + "%";
        message.textContent = "Carregando página…";
        try {
          const page = await pdf.getPage(index);
          if (id !== revision || !dialog.open) return;
          const base = page.getViewport({ scale: 1 });
          const width = Math.max(1, viewport.clientWidth - 2) * zoom;
          const ratio = Math.min(
            devicePixelRatio,
            2,
            Math.sqrt((8000000 * base.width) / base.height) / width,
          );
          const view = page.getViewport({
            scale: (width * ratio) / base.width,
          });
          canvas.width = Math.ceil(view.width);
          canvas.height = Math.ceil(view.height);
          canvas.style.width = width + "px";
          canvas.setAttribute(
            "aria-label",
            "Página " + index + " de " + pdf.numPages,
          );
          rendering = page.render({
            canvasContext: canvas.getContext("2d"),
            viewport: view,
          });
          await rendering.promise;
          if (id === revision) message.textContent = "";
        } catch {
          if (dialog.open && id === revision)
            message.textContent =
              "Não foi possível exibir a página. Baixe o original.";
        }
      }
      observer = new ResizeObserver(draw);
      observer.observe(viewport);
    } catch (error) {
      paper.remove();
      if (dialog.open)
        message.textContent = root.querySelector("button")
          ? "Leitura indisponível. Baixe o original."
          : error.message;
    }
  }
  if (comparison) return mount();
  const read = button("Ler PDF",mount);
  return [read, download];
}
