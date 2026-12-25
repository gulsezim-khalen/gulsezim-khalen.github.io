/**
 * Winter mode (1 December – 31 January): quiet snowfall that settles on cards and fields.
 * Move the cursor sideways along the snow: it rolls up into a growing clump that falls off at the edge of the card
 * or when you stop pushing. It grows with every bit of snow, without a limit, and rolls on to the next card in the row. Fallen clumps roll into a snowman in the corner. On a phone: slide a finger, or tap.
 * Everything is drawn by hand on one canvas that never catches clicks.
 */
const KEY = "ielts-winter", MAN = "ielts-snowman";
const LEDGES = ".auth-form .input,.auth-form .btn.fill,.search-btn,.main .card,.main .lesson-card,.main .lesson-hero,.main .stat,.main .list,.main .table-wrap,.main .task,.main .recent-card,.main .week-acc,.main .empty";
const STEP = 6, MAX_LEDGES = 14, FULL_AFTER = 80, REACH = 34;

export const inSeason = (d = new Date()) => d.getMonth() === 11 || d.getMonth() === 0;
export const winterOn = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export function setWinter(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ }
  dispatchEvent(new Event("winter"));
}

type Flake = { x: number; y: number; r: number; v: number; sway: number; ph: number; star: boolean; a: number };
type Ledge = { el: Element; x: number; y: number; w: number; pad: number; rad: number; h: number[]; top: number[]; drip: number[] };
type Ball = { x: number; y: number; vx: number; vy: number; r: number; rot: number; ground: boolean; dead?: boolean };
type Clump = { l: Ledge; x: number; off: number; vol: number; r: number; dir: number; rot: number; v: number; at: number };
type Puff = { x: number; y: number; vx: number; vy: number; r: number; life: number };

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Starts the snow and returns a function that stops it. */
export function startWinter(): () => void {
  const cv = document.createElement("canvas");
  cv.className = "winter"; cv.setAttribute("aria-hidden", "true");
  document.body.appendChild(cv);
  const g = cv.getContext("2d")!;
  let W = 0, H = 0, raf = 0, last = performance.now(), age = 0, scan = 0, topEdge = 0, art: DOMRect | null = null;
  let flakes: Flake[] = [], ledges: Ledge[] = [];
  let clump: Clump | null = null;
  let balls: Ball[] = [], puffs: Puff[] = [];
  const known = new WeakMap<Element, Ledge>();
  let snow = 0; // how much snow has rolled to the corner: 0…1, the snowman is ready at 1
  try { snow = clamp(+(localStorage.getItem(MAN) ?? 0) || 0, 0, 1); } catch { /* ignore */ }
  let shown = snow, wobble = 0;
  let ink = { flake: "", cap: "", shade: "", line: "", face: "", scarf: "", nose: "" };

  function palette() {
    const dark = document.documentElement.dataset.theme === "dark";
    ink = dark
      ? { flake: "233,222,243", cap: "#e9e0f1", shade: "#b9a8c9", line: "rgba(18,13,22,.35)", face: "#2a1d35", scarf: "#b2328f", nose: "#e58a5f" }
      : { flake: "176,155,203", cap: "#ffffff", shade: "#dccfeb", line: "rgba(91,35,132,.24)", face: "#3b2750", scarf: "#b2328f", nose: "#e58a5f" };
  }
  const flake = (anywhere: boolean): Flake => {
    const star = Math.random() < 0.14, r = star ? rnd(3.2, 5.2) : rnd(0.8, 2.1);
    return { x: rnd(-20, W + 20), y: anywhere ? rnd(0, H) : rnd(-30, -6), r, v: star ? rnd(16, 26) : 12 + r * rnd(9, 14), sway: rnd(5, 16), ph: rnd(0, 6.28), star, a: rnd(0.35, 0.8) };
  };
  function resize() {
    W = innerWidth; H = innerHeight;
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    const n = clamp(Math.round((W * H) / 30000), 14, 60);
    flakes = Array.from({ length: n }, () => flake(true));
    scan = 0;
  }

  /** The uneven top a ledge fills up to: a few long soft drifts, thinning out at both ends. */
  function profile(w: number) {
    const n = Math.max(3, Math.floor(w / STEP) + 1), a = rnd(0, 6), b = rnd(0, 6), c = rnd(0, 6), max = clamp(w / 26, 8, 13);
    const top: number[] = [], drip: number[] = [];
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * w, edge = Math.sin(Math.min(1, Math.min(x, w - x) / 34) * Math.PI / 2);
      top.push(max * (0.66 + 0.26 * Math.sin(x / 41 + a) + 0.1 * Math.sin(x / 17 + b)) * edge);
      drip.push((2.4 + 1.8 * Math.sin(x / 23 + c) + 0.9 * Math.sin(x / 9 + a)) * edge);
    }
    return { top, drip };
  }
  function findLedges() {
    const bar = document.querySelector(".topbar-mobile")?.getBoundingClientRect();
    topEdge = bar && bar.height ? bar.bottom : 0;
    art = document.querySelector(".auth-art")?.getBoundingClientRect() ?? null;
    const out: Ledge[] = [], picked: Element[] = [];
    if (!document.querySelector(".overlay")) for (const el of document.querySelectorAll(LEDGES)) {
      const r = el.getBoundingClientRect();
      if (r.width < 90 || r.height < 26 || r.bottom < 0 || r.top > H) continue;
      if (picked.some((p) => p.contains(el))) continue; // no snow inside a card
      picked.push(el);
      let l = known.get(el);
      if (!l || Math.abs(l.w - r.width) > 2) {
        const rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.height / 2, 40), pad = rad * 0.42 + 2;
        const p = profile(r.width - pad * 2), full = clamp(0.45 + age / FULL_AFTER, 0, 1);
        l = { el, x: 0, y: 0, w: r.width, pad, rad, ...p, h: p.top.map((t) => t * full) };
        known.set(el, l);
      }
      out.push(l);
      if (out.length >= MAX_LEDGES) break;
    }
    ledges = out;
  }
  const colX = (l: Ledge, i: number) => l.x + l.pad + (i / (l.h.length - 1)) * (l.w - l.pad * 2);
  /** How far the card's rounded edge has dropped at x. */
  const lip = (l: Ledge, x: number) => {
    const d = Math.min(x - l.x, l.x + l.w - x);
    return d >= l.rad ? 0 : (l.rad - Math.sqrt(Math.max(0, l.rad ** 2 - (l.rad - d) ** 2))) * 0.8;
  };

  function drawCap(l: Ledge) {
    if (l.y < topEdge + 4 || l.y > H + 14) return;
    const n = l.h.length;
    // separate drifts: a knocked-off gap is really empty
    for (let i = 0; i < n; i++) {
      if (l.h[i] <= 0.5) continue;
      let j = i; while (j + 1 < n && l.h[j + 1] > 0.5) j++;
      if (j - i >= 2) drift(l, i, j);
      i = j;
    }
  }
  function drift(l: Ledge, i0: number, i1: number) {
    const top: [number, number][] = [], low: [number, number][] = [];
    for (let i = i0; i <= i1; i++) {
      const x = colX(l, i), y = l.y + lip(l, x), k = Math.min(1, l.h[i] / 5);
      top.push([x, y - l.h[i]]); low.push([x, y + l.drip[i] * k + 0.6]);
    }
    const curve = (p: [number, number][]) => { for (let i = 0; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); };
    const s = top[0], e = top[top.length - 1], sl = low[0], el = low[low.length - 1];
    g.beginPath(); g.moveTo(sl[0] - 2, sl[1]); curve(top); g.lineTo(e[0], e[1]); g.lineTo(el[0] + 2, el[1]); curve(low.reverse()); g.closePath();
    const grad = g.createLinearGradient(0, l.y - 11, 0, l.y + 6);
    grad.addColorStop(0, ink.cap); grad.addColorStop(0.45, ink.cap); grad.addColorStop(1, ink.shade);
    g.save(); g.shadowColor = ink.line; g.shadowBlur = 5; g.shadowOffsetY = 2; g.fillStyle = grad; g.fill(); g.restore();
    // one thin contour along the top, so white snow reads on a white page
    g.beginPath(); g.moveTo(s[0] - 2, s[1] + l.h[i0]); curve(top); g.lineTo(e[0], e[1]); g.strokeStyle = ink.line; g.lineWidth = 0.8; g.stroke();
  }
  function drawFlake(f: Flake, t: number) {
    const x = f.x + Math.sin(t / 1900 + f.ph) * f.sway;
    const tone = art && x < art.right && f.y < art.bottom ? "255,255,255" : ink.flake; // white over the purple login art
    if (!f.star) { g.fillStyle = `rgba(${tone},${f.a})`; g.beginPath(); g.arc(x, f.y, f.r, 0, 6.29); g.fill(); return; }
    g.save(); g.translate(x, f.y); g.rotate(t / 5200 + f.ph);
    g.strokeStyle = `rgba(${tone},${f.a})`; g.lineWidth = 0.9; g.lineCap = "round"; g.beginPath();
    for (let k = 0; k < 6; k++) {
      g.rotate(Math.PI / 3); g.moveTo(0, 0); g.lineTo(0, -f.r);
      g.moveTo(-f.r * 0.26, -f.r * 0.86); g.lineTo(0, -f.r * 0.58); g.lineTo(f.r * 0.26, -f.r * 0.86);
    }
    g.stroke(); g.restore();
  }
  function drawSphere(x: number, y: number, r: number) {
    if (r < 0.5) return;
    const s = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.3, x, y, r * 1.05);
    s.addColorStop(0, ink.cap); s.addColorStop(0.6, ink.cap); s.addColorStop(1, ink.shade);
    g.fillStyle = s; g.strokeStyle = ink.line; g.lineWidth = 0.8;
    g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill(); g.stroke();
  }

  /** A clump of wet snow: a slightly lumpy ball that shows how it turns. */
  function drawClump(x: number, y: number, r: number, rot: number) {
    if (r < 7) return drawSphere(x, y, r);
    const n = 10, p: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * Math.PI * 2, k = r * (1 + 0.04 * Math.sin(i * 2.4) + 0.025 * Math.sin(i * 4.1 + 1));
      p.push([x + Math.cos(a) * k, y + Math.sin(a) * k]);
    }
    const s = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.3, x, y, r * 1.1);
    s.addColorStop(0, ink.cap); s.addColorStop(0.55, ink.cap); s.addColorStop(1, ink.shade);
    g.beginPath(); g.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
    for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2); }
    g.closePath(); g.fillStyle = s; g.strokeStyle = ink.line; g.lineWidth = 0.8; g.fill(); g.stroke();
    // one soft crease, so the turning is visible
    g.lineCap = "round"; g.beginPath(); g.arc(x, y, r * 0.6, rot, rot + 0.9); g.stroke();
  }

  const small = () => W < 700;
  const manX = () => W - (small() ? 34 : 58);
  const size = () => (small() ? 0.72 : 1);
  function drawSnowman(t: number) {
    if (shown < 0.02) return;
    const k = size(), x = manX(), part = (a: number, b: number) => clamp((shown - a) / (b - a), 0, 1);
    const r1 = 19 * k * Math.sqrt(part(0, 0.45)), r2 = 13.5 * k * Math.sqrt(part(0.45, 0.75)), r3 = 9.5 * k * Math.sqrt(part(0.75, 0.95)), done = part(0.95, 1);
    g.save(); g.translate(x, H + 2); g.rotate(Math.sin(t / 70) * 0.09 * wobble);
    // a low drift under him
    g.fillStyle = ink.cap; g.strokeStyle = ink.line; g.lineWidth = 0.8;
    g.beginPath(); g.ellipse(0, 2, 34 * k * part(0, 0.2), 7 * k * part(0, 0.2), 0, Math.PI, 0); g.fill(); g.stroke();
    const y1 = -r1 * 0.92, y2 = y1 - r1 * 0.82 - r2 * 0.62, y3 = y2 - r2 * 0.78 - r3 * 0.66;
    if (done > 0) { // twig arms, behind the body
      g.strokeStyle = ink.face; g.lineWidth = 1.2 * k; g.lineCap = "round"; g.globalAlpha = done; g.beginPath();
      g.moveTo(-r2 * 0.8, y2); g.lineTo(-r2 * 1.75, y2 - 6 * k); g.moveTo(-r2 * 1.45, y2 - 4 * k); g.lineTo(-r2 * 1.6, y2 - 9 * k);
      g.moveTo(r2 * 0.8, y2); g.lineTo(r2 * 1.7, y2 - 9 * k); g.moveTo(r2 * 1.42, y2 - 6.2 * k); g.lineTo(r2 * 1.82, y2 - 5 * k); g.stroke(); g.globalAlpha = 1;
    }
    drawSphere(0, y1, r1); drawSphere(0, y2, r2); drawSphere(0, y3, r3);
    if (done > 0) {
      g.globalAlpha = done;
      g.strokeStyle = ink.scarf; g.lineCap = "round"; g.lineWidth = 3.6 * k;
      g.beginPath(); g.moveTo(-r3 * 0.74, y3 + r3 * 0.72); g.quadraticCurveTo(0, y3 + r3 * 1.32, r3 * 0.74, y3 + r3 * 0.72); g.stroke();
      g.beginPath(); g.moveTo(r3 * 0.42, y3 + r3 * 1.02); g.lineTo(r3 * 0.66, y3 + r3 * 1.85); g.stroke();
      g.fillStyle = ink.face;
      for (const [dx, dy, r] of [[-3.1, -1.8, 1.05], [2.3, -1.8, 1.05]]) { g.beginPath(); g.arc(dx * k, y3 + dy * k, r * k, 0, 6.29); g.fill(); }
      for (const dy of [-1.5, 4]) { g.beginPath(); g.arc(-0.6 * k, y2 + dy * k, 0.95 * k, 0, 6.29); g.fill(); }
      g.fillStyle = ink.nose; g.beginPath(); g.moveTo(-0.6 * k, y3 - 0.2 * k); g.lineTo(-8 * k, y3 + 2.1 * k); g.lineTo(-0.6 * k, y3 + 2.4 * k); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
    g.restore();
  }

  function burst(x: number, y: number, n: number, power = 1) {
    for (let i = 0; i < n && puffs.length < 90; i++) puffs.push({ x, y, vx: rnd(-55, 55) * power, vy: rnd(-80, -10) * power, r: rnd(0.8, 2), life: rnd(0.35, 0.8) });
  }
  /** Knock the snow off around x; returns true if there was something to knock. */
  function knock(l: Ledge, x: number, push: number) {
    const col = (l.w - l.pad * 2) / (l.h.length - 1), c = (x - l.x - l.pad) / col, reach = REACH / col;
    let vol = 0;
    for (let i = Math.max(0, Math.floor(c - reach)); i <= Math.min(l.h.length - 1, Math.ceil(c + reach)); i++) {
      const cut = l.h[i] * Math.pow(Math.cos(clamp((i - c) / reach, -1, 1) * Math.PI / 2), 0.7);
      l.h[i] -= cut; vol += cut * col;
    }
    if (vol < 40) return false;
    const r = Math.max(4, bulk(vol)), y = l.y + 1;
    if (balls.length < 24) balls.push({ x: clamp(x, l.x + r, l.x + l.w - r), y: y - r * 0.4, vx: clamp(push, -170, 170) + rnd(-25, 25), vy: rnd(-95, -55), r, rot: 0, ground: false });
    burst(x, y - 4, 7);
    return true;
  }

  /** The ball is as big as the snow in it: no upper limit. */
  const bulk = (vol: number) => Math.sqrt(vol / Math.PI) * 0.92;
  /** The next card in the same row: the ball rolls on to it over the gap. */
  const beside = (l: Ledge, dir: number) => ledges.find((n) => n !== l && Math.abs(n.y - l.y) < 14 && (dir > 0 ? n.x - l.x - l.w : l.x - n.x - n.w) > -2 && (dir > 0 ? n.x - l.x - l.w : l.x - n.x - n.w) < 48);
  /** Let the clump go: it tips over the front of the card. */
  function drop() {
    const c = clump; clump = null;
    if (!c) return;
    if (c.r < 4.5) { burst(c.x, c.l.y - 3, 5); return; }
    if (balls.length < 24) balls.push({ x: c.x, y: c.l.y + lip(c.l, clamp(c.x, c.l.x + 4, c.l.x + c.l.w - 4)) - c.r + 1, vx: c.dir * clamp(Math.abs(c.v) * 0.3, 30, 190), vy: -40, r: c.r, rot: c.rot, ground: false });
    burst(c.x, c.l.y - 2, 6 + Math.round(c.r / 3));
  }
  /** The cursor moved along a ledge from a to b: scoop that snow into the clump and push it ahead. */
  function sweep(on: Ledge, a: number, b: number, v: number) {
    const dir = Math.sign(b - a) || 1;
    let l = on;
    if (clump && clump.l !== l) drop();
    if (!clump) clump = { l, x: clamp(a, l.x + 4, l.x + l.w - 4), off: 0, vol: 0, r: 0, dir, rot: 0, v, at: 0 };
    const c = clump, stops = Math.max(1, Math.ceil(Math.abs(b - a) / 8));
    let from = a;
    for (let k = 1; k <= stops; k++) { // small steps, so a fast flick still leaves one clean track
      const to = a + ((b - a) * k) / stops, front = to + dir * (c.r * 0.9 + 5), n = l.h.length, col = (l.w - l.pad * 2) / (n - 1), lo = Math.min(from, front), hi = Math.max(from, front);
      for (let i = Math.max(0, Math.floor((lo - l.x - l.pad) / col)); i <= Math.min(n - 1, Math.ceil((hi - l.x - l.pad) / col)); i++) {
        const cut = l.h[i] * 0.9; l.h[i] -= cut; c.vol += cut * col;
      }
      c.off += (dir * c.r * 0.75 - c.off) * 0.3; // turning back: the ball rolls round to the other side of the cursor
      const x = to + c.off;
      c.rot += (x - c.x) / Math.max(6, c.r); c.x = x; c.r = bulk(c.vol); from = to;
      c.dir = dir; c.v = v; c.at = performance.now();
      if (dir > 0 ? c.x > l.x + l.w - 2 : c.x < l.x + 2) {
        const next = beside(l, dir);
        if (!next) { drop(); return; }
        l = c.l = next;
      }
    }
    if (Math.random() < 0.35) burst(c.x + dir * c.r, l.y - 3, 1, 0.6);
  }

  function step(dt: number) {
    for (const f of flakes) {
      f.y += f.v * dt; f.x += 4 * dt;
      if (f.y > H + 8) Object.assign(f, flake(false));
    }
    const grow = dt / FULL_AFTER;
    for (const l of ledges) {
      const r = l.el.getBoundingClientRect(); l.x = r.left; l.y = r.top;
      for (let i = 0; i < l.h.length; i++) if (l.h[i] < l.top[i]) l.h[i] = Math.min(l.top[i], l.h[i] + l.top[i] * grow);
    }
    if (clump && (!ledges.includes(clump.l) || performance.now() - clump.at > 900)) drop(); // stopped pushing: it slides off
    const goal = manX(), floor = H - 1;
    for (const b of balls) {
      if (!b.ground) {
        b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += (b.vx * dt) / b.r;
        if (b.x < b.r || b.x > W - b.r) { b.vx *= -0.4; b.x = clamp(b.x, b.r, W - b.r); }
        if (b.y > floor - b.r) {
          b.y = floor - b.r; burst(b.x, floor, Math.round(b.r * 0.7), 0.7 + b.r / 40);
          if (b.vy > 160) b.vy *= -0.22; else { b.vy = 0; b.ground = true; }
        }
      } else {
        const d = goal - b.x, dir = Math.sign(d);
        b.vx += dir * 420 * dt; b.vx = clamp(b.vx, -340, 340); b.x += b.vx * dt; b.rot += (b.vx * dt) / b.r;
        if (b.r < 13) b.r += Math.abs(b.vx) * dt * 0.004; b.y = floor - b.r;
        if (Math.abs(d) < 26 * size()) {
          b.dead = true; burst(b.x, b.y, 9);
          if (snow < 1) { snow = Math.min(1, snow + (b.r * b.r) / 5200); try { localStorage.setItem(MAN, String(snow)); } catch { /* ignore */ } }
          wobble = 1;
        }
      }
    }
    balls = balls.filter((b) => !b.dead);
    for (const p of puffs) { p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    puffs = puffs.filter((p) => p.life > 0);
    shown += (snow - shown) * Math.min(1, dt * 5);
    wobble = Math.max(0, wobble - dt * 1.6);
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; age += dt;
    if ((scan -= dt) <= 0) { findLedges(); scan = 0.5; }
    step(dt);
    g.clearRect(0, 0, W, H);
    for (const f of flakes) drawFlake(f, now);
    for (const l of ledges) drawCap(l);
    drawSnowman(now);
    if (clump && clump.r > 1) drawClump(clump.x, clump.l.y + lip(clump.l, clamp(clump.x, clump.l.x + 4, clump.l.x + clump.l.w - 4)) - clump.r + 1.5, clump.r, clump.rot);
    for (const b of balls) drawClump(b.x, b.y, b.r, b.rot);
    for (const p of puffs) { g.fillStyle = `rgba(${ink.flake},${clamp(p.life * 1.6, 0, 0.9)})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.29); g.fill(); }
  }

  // Only the strip of snow above a card reacts, the page underneath works as usual.
  let px = -1, py = -1, pt = 0;
  // behind a big ball the cursor may be as high as the ball itself
  const inStrip = (l: Ledge, y: number) => y >= l.y - (clump?.l === l ? Math.max(20, clump.r * 2) : 20) && y <= l.y + 9;
  const hit = (x: number, y: number) => ledges.find((l) => x >= l.x && x <= l.x + l.w && inStrip(l, y));
  function track(x: number, y: number, t: number) {
    const ox = px, oy = py, dx = x - ox, v = (dx / Math.max(1, t - pt)) * 1000;
    px = x; py = y; pt = t;
    if (ox < 0 || document.querySelector(".overlay")) return;
    const l = clump && inStrip(clump.l, y) ? clump.l : hit(x, y);
    if (!l) { if (clump) drop(); return; }
    if (Math.abs(dx) < 1 || Math.abs(dx) < Math.abs(y - oy) * 0.7) return; // crossing the snow, not pushing it
    // the cursor may have come in from the side or left past the end between two events
    const from = clump?.l === l ? ox : inStrip(l, oy) ? clamp(ox, l.x, l.x + l.w) : x - Math.sign(dx) * Math.min(12, Math.abs(dx));
    sweep(l, from, x, v);
  }
  const move = (e: PointerEvent) => { if (e.pointerType !== "touch") track(e.clientX, e.clientY, e.timeStamp); };
  const touch = (e: TouchEvent) => { const f = e.touches[0]; if (f) track(f.clientX, f.clientY, e.timeStamp); };
  const lift = () => { px = -1; if (clump) drop(); };
  const down = (e: PointerEvent) => {
    if (document.querySelector(".overlay")) return;
    if (e.pointerType === "touch") {
      px = e.clientX; py = e.clientY; pt = e.timeStamp;
      const l = hit(e.clientX, e.clientY); if (l) { knock(l, e.clientX, rnd(-40, 40)); return; }
    }
    if (shown > 0.9 && Math.abs(e.clientX - manX()) < 26 && e.clientY > H - 88 * size() && !(e.target as Element).closest?.("a,button,input,textarea,select,label,[contenteditable]")) { wobble = 1; burst(manX(), H - 62 * size(), 10); }
  };
  const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const theme = new MutationObserver(palette);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  addEventListener("resize", resize); addEventListener("pointerdown", down, { passive: true }); addEventListener("pointermove", move, { passive: true });
  addEventListener("touchmove", touch, { passive: true }); addEventListener("touchend", lift); document.documentElement.addEventListener("pointerleave", lift); document.addEventListener("visibilitychange", vis);
  palette(); resize(); vis();

  return () => {
    cancelAnimationFrame(raf); theme.disconnect(); cv.remove();
    removeEventListener("resize", resize); removeEventListener("pointerdown", down); removeEventListener("pointermove", move);
    removeEventListener("touchmove", touch); removeEventListener("touchend", lift); document.documentElement.removeEventListener("pointerleave", lift); document.removeEventListener("visibilitychange", vis);
  };
}
