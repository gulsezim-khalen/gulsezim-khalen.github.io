// A short confetti burst from where the person last tapped (or the screen centre).
let last = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener("pointerdown", (e) => { last = { x: e.clientX, y: e.clientY }; }, { passive: true, capture: true });
const COLORS = ["#5b2384", "#b2328f", "#d45bb0", "#f2a6d3", "#7c3aa6", "#fde68a"];

export function confetti(n = 70) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas"), dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:10000";
  document.body.appendChild(c);
  const x = c.getContext("2d")!; x.scale(dpr, dpr);
  const ps = Array.from({ length: n }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 6 + Math.random() * 7;
    return { x: last.x, y: last.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
      w: 5 + Math.random() * 5, h: 3 + Math.random() * 4, c: COLORS[(Math.random() * COLORS.length) | 0] };
  });
  const t0 = performance.now();
  const tick = (t: number) => {
    const k = (t - t0) / 1400; x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += 0.32; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      x.save(); x.globalAlpha = Math.max(0, 1 - k * k); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore();
    }
    if (k < 1) requestAnimationFrame(tick); else c.remove();
  };
  requestAnimationFrame(tick);
}
