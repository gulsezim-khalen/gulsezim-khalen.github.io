/**
 * A short trail behind the mouse: a ribbon of ice with frost growing out of it in winter, small sparkles the rest of the year.
 * One canvas that never catches clicks; it draws only while something is still fading.
 */
export type TrailKind = "ice" | "sparkle";
const KEY = "ielts-trail";
export const trailOn = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export function setTrail(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ }
  dispatchEvent(new Event("trail"));
}

type Pt = { x: number; y: number; at: number };
type Frost = { x: number; y: number; a: number; len: number; at: number; barbs: number };
type Spark = { x: number; y: number; vx: number; vy: number; r: number; rot: number; at: number; life: number; c: number; dot: boolean };

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const RIBBON = 620, FROST = 1150; // ms

export function startTrail(kind: TrailKind): () => void {
  const cv = document.createElement("canvas");
  cv.className = "trail"; cv.setAttribute("aria-hidden", "true");
  document.body.appendChild(cv);
  const g = cv.getContext("2d")!;
  let W = 0, H = 0, raf = 0;
  let strokes: Pt[][] = [], frost: Frost[] = [], sparks: Spark[] = [];
  let px = -1, py = -1, pt = 0, next = 0, side = 1;
  let ice = { body: "", edge: "", core: "", frost: "" }, tones: string[] = [];

  function palette() {
    const dark = document.documentElement.dataset.theme === "dark";
    ice = dark
      ? { body: "rgba(150,205,240,.26)", edge: "rgba(190,228,250,.5)", core: "rgba(240,250,255,.75)", frost: "205,234,252" }
      : { body: "rgba(140,196,236,.42)", edge: "rgba(96,152,200,.5)", core: "rgba(255,255,255,.95)", frost: "88,146,196" };
    // sparkles take the colours of the theme: plum in IELTS, teal in General English
    const s = getComputedStyle(document.documentElement), v = (n: string, d: string) => s.getPropertyValue(n).trim() || d;
    tones = dark ? [v("--plum-t", "#c9a3e6"), v("--magenta-t", "#e7a6d1"), "#ffffff"] : [v("--plum", "#5b2384"), v("--violet", "#7c3aa6"), v("--orchid", "#d45bb0")];
  }
  function resize() {
    W = innerWidth; H = innerHeight;
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  }

  function add(x: number, y: number, t: number) {
    const now = performance.now();
    if (px < 0 || t - pt > 140) { px = x; py = y; pt = t; strokes.push([{ x, y, at: now }]); return; } // a new stroke after a pause
    const dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
    if (d < 4) return;
    if (kind === "ice") {
      if (!strokes.length) strokes.push([{ x: px, y: py, at: now }]);
      strokes[strokes.length - 1].push({ x, y, at: now });
    }
    // `next` = distance left until something grows; uneven on purpose, an even step looks like a thorny stem
    const dir = Math.atan2(dy, dx);
    let k = next;
    for (; k <= d; k += kind === "ice" ? rnd(12, 46) : rnd(6, 15)) {
      const sx = px + (dx * k) / d, sy = py + (dy * k) / d;
      if (kind === "ice") {
        if (Math.random() < 0.7) side = -side;
        // a fan of needles from one point, the middle one is the longest
        const n = Math.random() < 0.45 ? 1 : 3, len = rnd(8, 21), a = dir + side * rnd(0.7, 1.35);
        for (let q = 0; q < n && frost.length < 110; q++) {
          const off = n === 1 ? 0 : (q - 1) * rnd(0.45, 0.7);
          frost.push({ x: sx, y: sy, a: a + off, len: off ? len * rnd(0.45, 0.65) : len, at: now, barbs: off ? 1 : len > 13 ? 3 : 2 });
        }
      } else if (sparks.length < 110) {
        const dot = Math.random() < 0.4;
        sparks.push({ x: sx + rnd(-9, 9), y: sy + rnd(-9, 9), vx: rnd(-14, 14), vy: rnd(6, 34), r: dot ? rnd(1, 2.1) : rnd(4.5, 10), rot: rnd(-0.25, 0.25), at: now, life: rnd(550, 1000), c: Math.floor(Math.random() * 3), dot });
      }
    }
    next = k - d;
    px = x; py = y; pt = t;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /** One smooth ribbon, thin where it is old, so nothing overlaps and darkens. */
  function ribbon(p: Pt[], now: number) {
    if (p.length < 3) return;
    const m = p.slice(1).map((q, i) => ({ x: (q.x + p[i].x) / 2, y: (q.y + p[i].y) / 2, at: q.at }));
    m.push(p[p.length - 1]);
    const L: [number, number][] = [], R: [number, number][] = [], n = m.length;
    for (let i = 0; i < n; i++) {
      const a = m[Math.max(0, i - 1)], b = m[Math.min(n - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const life = Math.max(0, 1 - (now - m[i].at) / RIBBON), tip = Math.min(1, (n - 1 - i) / 3 + 0.25), w = 5.4 * Math.pow(life, 0.8) * tip * (0.88 + 0.12 * Math.sin(i * 1.7));
      const nx = (-(b.y - a.y) / d) * w, ny = ((b.x - a.x) / d) * w;
      L.push([m[i].x + nx, m[i].y + ny]); R.push([m[i].x - nx, m[i].y - ny]);
    }
    const line = (q: [number, number][]) => { for (let i = 0; i < q.length - 1; i++) g.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); g.lineTo(q[q.length - 1][0], q[q.length - 1][1]); };
    g.beginPath(); g.moveTo(L[0][0], L[0][1]); line(L); g.lineTo(R[n - 1][0], R[n - 1][1]); line(R.reverse()); g.closePath();
    g.fillStyle = ice.body; g.fill(); g.strokeStyle = ice.edge; g.lineWidth = 0.7; g.stroke();
    // a thin highlight on the upper side: reads as ice, not as ink
    g.beginPath(); g.moveTo(m[0].x, m[0].y - 0.9); line(m.map((q) => [q.x, q.y - 0.9])); g.strokeStyle = ice.core; g.lineWidth = 1; g.stroke();
  }
  /** A little needle of frost with side barbs: grows quickly, then melts. */
  function needle(f: Frost, now: number) {
    const t = (now - f.at) / FROST, up = Math.min(1, t / 0.22), len = f.len * (1 - Math.pow(1 - up, 3)), a = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55;
    const c = Math.cos(f.a), s = Math.sin(f.a);
    g.strokeStyle = `rgba(${ice.frost},${0.75 * a})`; g.lineWidth = 0.9; g.beginPath();
    g.moveTo(f.x, f.y); g.lineTo(f.x + c * len, f.y + s * len);
    for (let i = 1; i <= f.barbs; i++) {
      const k = (len * i) / (f.barbs + 1), b = (len - k) * 0.5, x = f.x + c * k, y = f.y + s * k;
      for (const e of [-0.95, 0.95]) { g.moveTo(x, y); g.lineTo(x + Math.cos(f.a + e) * b, y + Math.sin(f.a + e) * b); }
    }
    g.stroke();
  }
  /** A four-point sparkle that opens, twinkles and closes. */
  function spark(p: Spark, now: number) {
    const t = (now - p.at) / p.life, s = t, x = p.x + p.vx * s, y = p.y + p.vy * s * s, k = Math.sin(Math.min(1, t) * Math.PI), r = p.r * Math.pow(k, 0.7);
    g.globalAlpha = 0.9 * Math.min(1, k * 1.6); g.fillStyle = tones[p.c];
    g.beginPath();
    if (p.dot) g.arc(x, y, r, 0, 6.29);
    else {
      const w = r * 0.72, q = r * 0.1; // q keeps the waist from pinching to nothing
      g.save(); g.translate(x, y); g.rotate(p.rot); g.moveTo(0, -r);
      g.quadraticCurveTo(q, -q, w, 0); g.quadraticCurveTo(q, q, 0, r); g.quadraticCurveTo(-q, q, -w, 0); g.quadraticCurveTo(-q, -q, 0, -r); g.restore();
    }
    g.fill(); g.globalAlpha = 1;
  }

  function frame() {
    const now = performance.now();
    raf = 0; g.clearRect(0, 0, W, H); g.lineCap = "round"; g.lineJoin = "round";
    strokes = strokes.map((s) => s.filter((p) => now - p.at < RIBBON)).filter((s, i, all) => s.length > 0 || i === all.length - 1);
    frost = frost.filter((f) => now - f.at < FROST); sparks = sparks.filter((p) => now - p.at < p.life);
    for (const f of frost) needle(f, now);
    for (const s of strokes) ribbon(s, now);
    for (const p of sparks) spark(p, now);
    if (frost.length || sparks.length || strokes.some((s) => s.length)) raf = requestAnimationFrame(frame);
  }

  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const all = e.getCoalescedEvents?.() ?? [];
    for (const q of all.length ? all : [e]) add(q.clientX, q.clientY, q.timeStamp);
  };
  const leave = () => { px = -1; };
  // the page moves under a still cursor: an old trail would hang in the wrong place
  const scroll = () => { strokes = []; frost = []; sparks = []; px = -1; };
  const look = new MutationObserver(palette);
  look.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-space"] });
  addEventListener("resize", resize); addEventListener("pointermove", move, { passive: true }); addEventListener("scroll", scroll, { passive: true, capture: true });
  document.documentElement.addEventListener("pointerleave", leave);
  palette(); resize();
  return () => {
    cancelAnimationFrame(raf); look.disconnect(); cv.remove();
    removeEventListener("resize", resize); removeEventListener("pointermove", move); removeEventListener("scroll", scroll, { capture: true });
    document.documentElement.removeEventListener("pointerleave", leave);
  };
}
