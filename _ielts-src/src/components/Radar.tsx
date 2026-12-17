/** Skills radar (0–9 bands). Missing values are drawn at 0 and labelled “—”. */
export default function Radar({ values }: { values: { label: string; value: number | null }[] }) {
  const n = values.length, cx = 150, cy = 140, R = 100;
  const pt = (i: number, r: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const ring = (k: number) => values.map((_, i) => pt(i, (R * k) / 9).join(",")).join(" ");
  const shape = values.map((v, i) => pt(i, (R * Math.max(0, Math.min(9, v.value ?? 0))) / 9).join(",")).join(" ");
  return (
    <svg viewBox="0 0 300 290" style={{ width: "100%", maxWidth: 320 }}>
      {[3, 5, 7, 9].map((k) => <polygon key={k} points={ring(k)} fill="none" stroke="var(--line)" />)}
      {values.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--line)" />; })}
      <polygon points={shape} fill="rgba(178,50,143,.18)" stroke="#b2328f" strokeWidth="2" />
      {values.map((v, i) => {
        const [x, y] = pt(i, R + 24);
        return (
          <text key={v.label} x={x} y={y} textAnchor="middle" fontSize="11" fill="#4b3a58" fontFamily="Manrope">
            <tspan x={x} dy="0">{v.label}</tspan>
            <tspan x={x} dy="13" fontWeight="700" fill="#5b2384">{v.value != null ? v.value.toFixed(1) : "—"}</tspan>
          </text>
        );
      })}
    </svg>
  );
}
