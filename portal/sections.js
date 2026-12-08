function sectionMenu(id, onShow = () => {}) {
  const buttons = [
    ...document.getElementById(id).querySelectorAll("[data-view]"),
  ];
  function show(view) {
    for (const button of buttons) {
      const selected = button.dataset.view === view;
      button.setAttribute("aria-current", selected ? "page" : "false");
      document.getElementById(button.dataset.view).hidden = !selected;
    }
    onShow(view);
  }
  for (const button of buttons)
    button.onclick = () => show(button.dataset.view);
  show(buttons[0].dataset.view);
  return show;
}
