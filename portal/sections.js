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

const sidebar = document.querySelector(".sidebar");
const navToggle = sidebar.querySelector(".nav-toggle");
function toggleNav(open) {
  navToggle.setAttribute("aria-expanded", String(open));
  sidebar.classList.toggle("expanded", open);
}
navToggle.onclick = () =>
  toggleNav(navToggle.getAttribute("aria-expanded") !== "true");
sidebar.addEventListener("click", (event) => {
  if (event.target.closest("[data-view], #exit, #logout")) {
    toggleNav(false);
    if (matchMedia("(max-width: 760px)").matches) navToggle.focus();
  }
});
sidebar.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && sidebar.classList.contains("expanded")) {
    toggleNav(false);
    navToggle.focus();
  }
});
