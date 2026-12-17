// Global touches that work on every page without editing each one.

/** Tabs: the coloured pill glides to the chosen tab instead of jumping. */
function placePill(tabs: HTMLElement) {
  const on = tabs.querySelector<HTMLElement>(":scope > button.on");
  if (!on) { tabs.classList.remove("glide"); return; }
  tabs.classList.add("glide");
  tabs.style.setProperty("--gx", `${on.offsetLeft}px`);
  tabs.style.setProperty("--gw", `${on.offsetWidth}px`);
  tabs.style.setProperty("--gy", `${on.offsetTop}px`);
  tabs.style.setProperty("--gh", `${on.offsetHeight}px`);
}
/** Icon-only buttons get a readable label on hover (from their title). */
function labelIcons(root: ParentNode) {
  root.querySelectorAll<HTMLElement>(".icon-btn[title]:not([data-tip])").forEach((b) => {
    b.dataset.tip = b.title; if (!b.getAttribute("aria-label")) b.setAttribute("aria-label", b.title); b.removeAttribute("title");
  });
}
export function startFx() {
  let queued = false;
  const run = () => { queued = false; document.querySelectorAll<HTMLElement>(".tabs").forEach(placePill); labelIcons(document); };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  new MutationObserver(schedule).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", schedule);
  schedule();
}
