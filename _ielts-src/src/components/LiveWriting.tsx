import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { Avatar } from "./ui";

const WINDOW_MIN = 3; // a document typed in during the last 3 minutes counts as "writing now"

export interface LiveDoc { id: string; student_id: string; title: string; word_count: number | null; updated_at: string; profiles?: any }

/** Documents students are typing in right now (refreshes every 15 s). */
export function useLiveDocs(studentId?: string, enabled = true) {
  const [docs, setDocs] = useState<LiveDoc[]>([]);
  useEffect(() => {
    if (!enabled) { setDocs([]); return; }
    let stop = false;
    const tick = async () => {
      let q = supabase.from("writing_docs").select("id,student_id,title,word_count,updated_at, profiles(full_name,username,avatar_url)")
        .eq("status", "draft").gt("updated_at", new Date(Date.now() - WINDOW_MIN * 60000).toISOString()).order("updated_at", { ascending: false });
      if (studentId) q = q.eq("student_id", studentId);
      const { data } = await q;
      if (!stop) setDocs(((data ?? []) as LiveDoc[]).filter((d) => d.profiles));
    };
    tick();
    const t = setInterval(tick, 15000);
    return () => { stop = true; clearInterval(t); };
  }, [studentId, enabled]);
  return docs;
}

/** "Writing now" panel for the teacher: join a student's live document in one click. */
export default function LiveWriting() {
  const docs = useLiveDocs();
  if (!docs.length) return null;
  return (
    <div className="live-panel">
      <div className="live-head"><span className="live-dot" /> Writing now</div>
      <div className="live-list">
        {docs.map((d) => (
          <Link key={d.id} to={`/writing/${d.id}`} className="live-item">
            <Avatar p={d.profiles} />
            <span className="grow"><b>{d.profiles?.full_name || d.profiles?.username}</b><span className="muted small">{d.title} · {d.word_count ?? 0} words</span></span>
            <span className="btn sm fill">Join live</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
