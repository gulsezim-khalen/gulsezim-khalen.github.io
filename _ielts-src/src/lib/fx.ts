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
const REVEAL = ".card,.lesson-card,.stat,.recent-card,.week-acc,.pick-card,.list,.lesson-hero,.course-item";
const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let io: IntersectionObserver | null = null;
/** Cards fade and rise into place the first time they scroll into view. */
function reveal(root: ParentNode) {
  if (reduce() || !("IntersectionObserver" in window)) return;
  io ??= new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { const el = e.target as HTMLElement; el.classList.add("rv-in"); io!.unobserve(el); }
  }), { rootMargin: "0px 0px -6% 0px" });
  let i = 0;
  root.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
    if (el.dataset.rv || el.closest(".modal")) return;
    el.dataset.rv = "1";
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) { el.style.setProperty("--rv-d", `${Math.min(i++, 8) * 45}ms`); }
    el.classList.add("rv"); io!.observe(el);
  });
}
/** A soft light follows the pointer across cards (bento-style hover). */
function spotlight() {
  const sel = ".card,.lesson-card,.stat,.recent-card,.pick-card,.week-acc";
  let tilted: HTMLElement | null = null;
  const untilt = () => { if (tilted) { tilted.classList.remove("tilt"); tilted = null; } };
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const el = (e.target as HTMLElement)?.closest?.(sel) as HTMLElement | null;
    if (!el) { untilt(); return; }
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
    if (el.classList.contains("stat") && !reduce()) {
      if (tilted !== el) { untilt(); tilted = el; el.classList.add("tilt"); }
      el.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 10}deg`);
      el.style.setProperty("--rx", `${-((e.clientY - r.top) / r.height - 0.5) * 10}deg`);
    } else untilt();
  }, { passive: true });
  document.addEventListener("pointerleave", untilt);
}
const TITLES: [RegExp, string][] = [
  [/^\/$/, "Home"], [/^\/lessons\/[^/]+\/edit/, "Edit lesson"], [/^\/lessons\/./, "Lesson"], [/^\/lessons/, "Lessons"],
  [/^\/section\/(\w+)/, "$1"], [/^\/library/, "Library"], [/^\/calendar/, "Calendar"], [/^\/course/, "My course"],
  [/^\/vocabulary/, "Vocabulary"], [/^\/mocks?/, "Mock tests"], [/^\/students\/./, "Student"], [/^\/students/, "Students"],
  [/^\/reviews/, "Reviews"], [/^\/team/, "Team"], [/^\/program/, "Programme"], [/^\/writing/, "Writing"],
  [/^\/practice/, "Practice"], [/^\/my-writing/, "My writing"], [/^\/results/, "Results"], [/^\/profile/, "Profile"],
];
/** Each page gets its own tab title ("Library · IELTS Studio"). */
function title() {
  const path = location.hash.replace(/^#/, "").split("?")[0] || "/";
  for (const [re, t] of TITLES) {
    const m = path.match(re);
    if (m) { const name = t.replace("$1", m[1] ?? ""); document.title = `${name.charAt(0).toUpperCase()}${name.slice(1)} · IELTS Studio`; return; }
  }
  document.title = "IELTS Studio · Julie";
}
export function startFx() {
  let queued = false;
  spotlight();
  window.addEventListener("hashchange", title); title();
  const run = () => { queued = false; document.querySelectorAll<HTMLElement>(".tabs").forEach(placePill); labelIcons(document); reveal(document); };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  new MutationObserver(schedule).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", schedule);
  schedule();
}
