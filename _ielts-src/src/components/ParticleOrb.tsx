import { useEffect, useRef } from "react";

/** A slowly turning globe of dots for the sign-in art (canvas, no libraries). */
export default function ParticleOrb({ size = 360 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = size * dpr; c.height = size * dpr; ctx.scale(dpr, dpr);
    const N = 700, R = size * 0.38, pts: [number, number, number][] = [];
    const g = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = g * i; pts.push([Math.cos(t) * r, y, Math.sin(t) * r]); }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let a = 0, raf = 0, mx = 0, my = 0;
    const move = (e: PointerEvent) => { const b = c.getBoundingClientRect(); mx = (e.clientX - b.left) / b.width - 0.5; my = (e.clientY - b.top) / b.height - 0.5; };
    window.addEventListener("pointermove", move, { passive: true });
    const draw = () => {
      ctx.clearRect(0, 0, size, size);
      const ay = a + mx * 0.8, ax = 0.35 + my * 0.6, cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
      for (const [x, y, z] of pts) {
        const x1 = x * cy - z * sy, z1 = x * sy + z * cy, y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
        const k = (z2 + 1.6) / 2.6, px = size / 2 + x1 * R, py = size / 2 + y1 * R;
        ctx.fillStyle = `rgba(255,${200 + Math.round(40 * k)},${235},${0.15 + 0.75 * k * k})`;
        ctx.beginPath(); ctx.arc(px, py, 0.6 + 1.5 * k, 0, 6.283); ctx.fill();
      }
      a += 0.0035; if (!still) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", move); };
  }, [size]);
  return <canvas ref={ref} className="orb" style={{ width: size, height: size }} aria-hidden />;
}
