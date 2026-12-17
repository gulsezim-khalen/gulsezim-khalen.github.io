import { Link } from "react-router-dom";
import { getRecent, ago } from "../lib/recent";

const KIND: Record<string, string> = { lesson: "Lesson", writing: "Writing", student: "Student", material: "Material" };

/** "Continue where you left off": the last things opened on this device. */
export function RecentStrip({ uid, title }: { uid?: string; title: string }) {
  const items = getRecent(uid).slice(0, 4);
  if (!items.length) return null;
  return (
    <section style={{ marginBottom: 28 }}>
      <div className="eyebrow" style={{ marginBottom: 10 }}>{title}</div>
      <div className="recent-row">
        {items.map((r) => (
          <Link key={r.path} to={r.path} className="recent-card">
            <small>{KIND[r.kind]} · {ago(r.at)}</small>
            <b>{r.title}</b>
          </Link>
        ))}
      </div>
    </section>
  );
}
