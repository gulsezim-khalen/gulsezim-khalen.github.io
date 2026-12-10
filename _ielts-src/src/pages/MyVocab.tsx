import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { Lesson, VocabItem } from "../lib/types";
import VocabStudy from "../components/VocabStudy";
import { Empty, Spinner } from "../components/ui";

/** All words from the lessons a student can open, to review any time. */
export default function MyVocab() {
  const [items, setItems] = useState<VocabItem[] | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [pick, setPick] = useState("all");
  useEffect(() => {
    Promise.all([supabase.from("vocab_items").select("*").order("position"), supabase.from("lessons").select("*").order("created_at", { ascending: false })])
      .then(([v, l]) => { setItems((v.data ?? []) as VocabItem[]); setLessons((l.data ?? []) as Lesson[]); });
  }, []);
  if (!items) return <Spinner />;
  const withWords = lessons.filter((l) => items.some((x) => x.lesson_id === l.id));
  const shown = pick === "all" ? items : items.filter((x) => x.lesson_id === pick);
  return (
    <div style={{ maxWidth: 940 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Vocabulary</div>
          <h1>My <em>words</em></h1>
          <p className="lede">Every topic word from your lessons. Listen, learn with flashcards, test yourself — before each speaking class.</p>
        </div>
        {withWords.length > 0 && (
          <select className="input" style={{ width: "auto" }} value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="all">All topics ({items.length} words)</option>
            {withWords.map((l) => <option key={l.id} value={l.id}>{l.section} · {l.title} ({items.filter((x) => x.lesson_id === l.id).length})</option>)}
          </select>
        )}
      </div>
      {items.length === 0 ? <Empty title="No words yet">Words appear here when your teacher opens a lesson with vocabulary.</Empty>
        : <VocabStudy key={pick} items={shown} />}
    </div>
  );
}
