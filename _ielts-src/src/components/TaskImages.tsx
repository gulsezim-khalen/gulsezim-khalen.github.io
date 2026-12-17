import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { Icon, Modal, useToast } from "./ui";

async function urls(paths: string[]) {
  if (!paths.length) return {};
  const { data } = await supabase.storage.from("task-images").createSignedUrls(paths, 3600);
  const m: Record<string, string> = {};
  (data ?? []).forEach((x) => { if (x.path && x.signedUrl) m[x.path] = x.signedUrl; });
  return m;
}

/** Shows a task's pictures (Task 1 charts, maps, diagrams); click to enlarge. */
export function TaskImages({ paths, large }: { paths: string[]; large?: boolean }) {
  const [map, setMap] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { urls(paths).then(setMap); }, [paths.join("|")]);
  if (!paths.length) return null;
  return (
    <>
      <div className={`task-imgs ${large ? "large" : ""}`}>
        {paths.map((p) => map[p] ? <img key={p} src={map[p]} alt="Task" onClick={() => setOpen(map[p])} /> : <div key={p} className="task-img-ph" />)}
      </div>
      {open && (
        <Modal wide title="Task picture" onClose={() => setOpen(null)} foot={<a className="btn sm" href={open} target="_blank" rel="noreferrer">{Icon.ext} Open full size</a>}>
          <img className="viewer-img" src={open} alt="Task" style={{ background: "var(--card)" }} />
        </Modal>
      )}
    </>
  );
}

/** Teacher's uploader for task pictures. */
export function TaskImagesEditor({ paths, onChange }: { paths: string[]; onChange: (p: string[]) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const added: string[] = [];
    for (const f of Array.from(files)) {
      const path = `${crypto.randomUUID()}/${f.name.replace(/[^\w.\-]+/g, "_")}`;
      const { error } = await supabase.storage.from("task-images").upload(path, f, { contentType: f.type });
      if (error) { toast(error.message); continue; }
      added.push(path);
    }
    setBusy(false);
    if (added.length) onChange([...paths, ...added]);
  }
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span style={{ fontSize: 11, letterSpacing: ".16em", textTransform: "uppercase", fontWeight: 700, color: "var(--ink-2)" }}>
        Task pictures <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 400, color: "var(--muted)" }}>— chart, table, map or process for Task 1 (PNG / JPG)</span>
      </span>
      {paths.length > 0 && (
        <div className="row" style={{ alignItems: "flex-start" }}>
          {paths.map((p) => (
            <div key={p} style={{ position: "relative" }}>
              <TaskImages paths={[p]} />
              <button className="icon-btn danger" title="Remove picture" style={{ position: "absolute", top: 4, right: 4, background: "var(--card)" }}
                onClick={() => onChange(paths.filter((x) => x !== p))}>{Icon.x}</button>
            </div>
          ))}
        </div>
      )}
      <div
        className="drop" style={{ padding: 16 }}
        onClick={() => ref.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
        onPaste={(e) => add(e.clipboardData.files)} tabIndex={0}>
        {busy ? "Uploading…" : <><b>Add picture</b> <span className="muted small">— click, drop, or paste a screenshot here</span></>}
      </div>
      <input ref={ref} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
