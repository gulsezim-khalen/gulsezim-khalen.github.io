import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import type { Material } from "../lib/types";
import { uploadMaterial, addLink, fmtSize } from "../lib/materials";
import { fuzzyMatch } from "../lib/fuzzy";
import { FileIcon, Icon, Modal, useToast } from "./ui";

/** Choose materials from the library (and upload new ones on the spot). */
export default function MaterialPicker({ course = "ielts", selected, onClose, onSave }: { course?: string; selected: string[]; onClose: () => void; onSave: (ids: string[]) => void }) {
  const [all, setAll] = useState<Material[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set(selected));
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState({ name: "", url: "" });
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const load = () => supabase.from("materials").select("*").order("created_at", { ascending: false }).then(({ data }) => setAll((data ?? []) as Material[]));
  useEffect(() => { load(); }, []);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const ids: string[] = [];
      for (const f of Array.from(files)) ids.push((await uploadMaterial(f, "", course)).id);
      setSel(new Set([...sel, ...ids])); await load();
    } catch (e: any) { toast(e.message); }
    setBusy(false);
  }
  async function saveLink() {
    if (!link.url) return;
    try { const m = await addLink(link.name, link.url, "", course); setSel(new Set([...sel, m.id])); setLink({ name: "", url: "" }); load(); }
    catch (e: any) { toast(e.message); }
  }
  const toggle = (id: string) => { const s = new Set(sel); s.has(id) ? s.delete(id) : s.add(id); setSel(s); };
  const shown = all.filter((m) => fuzzyMatch(q, `${m.name} ${m.folder ?? ""}`));

  return (
    <Modal title="Attach materials" onClose={onClose}
      foot={<><span className="muted small" style={{ marginRight: "auto" }}>{sel.size} selected</span>
        <button className="btn quiet sm" onClick={onClose}>Cancel</button>
        <button className="btn fill sm" onClick={() => onSave([...sel])}>Attach</button></>}>
      <div className="stack">
        <div className="row">
          <input className="input" placeholder="Search library…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1 }} />
          <button className="btn sm" disabled={busy} onClick={() => fileRef.current?.click()}>{Icon.upload} {busy ? "Uploading…" : "Upload"}</button>
          <input ref={fileRef} type="file" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.pptx,.ppt,.xlsx,.xls,.docx,.doc" onChange={(e) => upload(e.target.files)} />
        </div>
        <div className="row">
          <input className="input" placeholder="Link title" value={link.name} onChange={(e) => setLink({ ...link, name: e.target.value })} style={{ flex: 1 }} />
          <input className="input" placeholder="https://…" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} style={{ flex: 2 }} />
          <button className="btn sm" onClick={saveLink}>{Icon.link} Add</button>
        </div>
        <div className="list" style={{ maxHeight: 360, overflow: "auto" }}>
          {shown.length === 0 && <div className="muted">Library is empty — upload a file or add a link.</div>}
          {shown.map((m) => (
            <label key={m.id} className={`check ${sel.has(m.id) ? "on" : ""}`} style={{ border: 0, borderBottom: "1px solid var(--line)" }}>
              <input type="checkbox" checked={sel.has(m.id)} onChange={() => toggle(m.id)} />
              <FileIcon kind={m.kind} />
              <span className="grow" style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 600 }}>{m.name}</b> <span className="muted small">{fmtSize(m.size)}</span></span>
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
}
