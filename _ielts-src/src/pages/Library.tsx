import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { Material, MaterialKind } from "../lib/types";
import { courseTitle, type CourseId } from "../lib/courses";
import { lastLevel, type Space } from "../lib/space";
import { LevelTabs } from "../components/CourseTabs";
import { uploadMaterial, addLink, deleteMaterial, fmtSize } from "../lib/materials";
import FileViewer from "../components/FileViewer";
import { fuzzyMatch } from "../lib/fuzzy";
import { Empty, FileIcon, Icon, Modal, Spinner, fmtDate, useToast, HoldButton } from "../components/ui";

const FILTERS: (MaterialKind | "all")[] = ["all", "page", "pdf", "image", "pptx", "xlsx", "docx", "url"];
const LABEL: Record<string, string> = { page: "Pages", all: "All", pdf: "PDF", image: "Images", pptx: "Slides", xlsx: "Sheets", docx: "Docs", url: "Links" };

export default function Library({ space = "ielts" }: { space?: Space }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<Material[] | null>(null);
  const [usage, setUsage] = useState<Record<string, string[]>>({});
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<Material | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState({ name: "", url: "", folder: "" });
  const [course, setCourse] = useState<CourseId>(space === "ge" ? lastLevel : "ielts");
  const [folder, setFolder] = useState("");
  const [order, setOrder] = useState<Record<string, number>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    const { data } = await supabase.from("materials").select("*").order("created_at", { ascending: false });
    // course order: a material sits where its first lesson sits in the weekly programme
    const [{ data: lmo }, { data: pw }] = await Promise.all([
      supabase.from("lesson_materials").select("material_id, lesson_id, position"),
      supabase.from("program_weeks").select("lesson_id, week, position"),
    ]);
    const lp = new Map((pw ?? []).map((p: any) => [p.lesson_id, p.week * 100 + p.position * 10]));
    const ord: Record<string, number> = {};
    (lmo ?? []).forEach((x: any) => { const v = lp.get(x.lesson_id); if (v != null) ord[x.material_id] = Math.min(ord[x.material_id] ?? 1e9, v + (x.position ?? 0)); });
    setOrder(ord);
    setItems((data ?? []) as Material[]);
    if (isAdmin) {
      const { data: lm } = await supabase.from("lesson_materials").select("material_id, lessons(title)");
      const u: Record<string, string[]> = {};
      (lm ?? []).forEach((x: any) => { (u[x.material_id] ??= []).push(x.lessons?.title); });
      setUsage(u);
    }
  }
  useEffect(() => { load(); }, [isAdmin]);

  async function upload(files: FileList | File[] | null) {
    if (!files || !files.length) return;
    const arr = Array.from(files);
    try {
      for (const [i, f] of arr.entries()) { setBusy(`Uploading ${i + 1}/${arr.length}: ${f.name}`); await uploadMaterial(f, folder.trim(), course); }
      toast(`${arr.length} file${arr.length > 1 ? "s" : ""} uploaded`);
    } catch (e: any) { toast(e.message); }
    setBusy(null); load();
  }

  if (!items) return <Spinner />;
  const here = items.filter((m) => !isAdmin || (m.course ?? "ielts") === course);
  const folders = [...new Set(here.map((m) => m.folder).filter(Boolean))];
  const shown = here.filter((m) => (filter === "all" || m.kind === filter) && fuzzyMatch(q, `${m.name} ${m.folder ?? ""}`));
  const groups = new Map<string, Material[]>();
  const key = (m: Material) => order[m.id] ?? 1e9;
  const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  [...shown].sort((a, b) => key(a) - key(b) || natural(a.name, b.name))
    .forEach((m) => { const k = m.folder || ""; groups.set(k, [...(groups.get(k) ?? []), m]); });
  const gkey = (ms: Material[]) => Math.min(...ms.map(key));

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">{isAdmin ? courseTitle(course) : "Materials"}</div>
          <h1>{isAdmin ? <>The <em>library</em></> : <>Your <em>materials</em></>}</h1>
          <p className="lede">{isAdmin ? "Every file and link lives here. Attach them to lessons and open them to students on the Students page." : "Files your teacher has opened for you."}</p>
        </div>
        {isAdmin && <div className="row">
          <button className="btn" onClick={() => setLinkOpen(true)}>{Icon.link} Add link</button>
          <button className="btn fill" onClick={() => fileRef.current?.click()}>{Icon.upload} Upload files</button>
          <input ref={fileRef} type="file" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.pptx,.ppt,.xlsx,.xls,.docx,.doc" onChange={(e) => upload(e.target.files)} />
        </div>}
      </div>

      {isAdmin && space === "ge" && <div style={{ marginBottom: 14 }}><LevelTabs value={course} onChange={setCourse} /></div>}
      {isAdmin && (
        <div className={`drop ${over ? "over" : ""}`} style={{ marginBottom: 22 }}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}
          onClick={() => fileRef.current?.click()}>
          {busy ? <span>{busy}</span> : <><b>Drop files here</b> <span className="muted">— PDF, PNG, JPEG, PPTX, XLSX, DOCX (up to 50 MB)</span></>}
          <div className="row" style={{ justifyContent: "center", marginTop: 10 }} onClick={(e) => e.stopPropagation()}>
            <span className="muted small">Folder:</span>
            <input className="input" list="folders" style={{ width: 220, padding: "6px 10px" }} placeholder="optional, e.g. Writing Task 2" value={folder} onChange={(e) => setFolder(e.target.value)} />
            <datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
          </div>
        </div>
      )}

      <div className="row between" style={{ marginBottom: 18 }}>
        <div className="tabs">{FILTERS.map((f) => <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{LABEL[f]}</button>)}</div>
        <input className="input" style={{ width: 260 }} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {shown.length === 0 ? <Empty title={isAdmin ? "Nothing here yet" : "No materials yet"}>{!isAdmin && <p>Your teacher will open files for you.</p>}</Empty> : (
        <div className="stack lg">
          {[...groups.entries()].sort(([a, x], [b, y]) => gkey(x) - gkey(y) || natural(a, b)).map(([g, ms]) => (
            <div key={g} className={`lib-group sec-${(g || "none").replace(/\s+/g, "")}`}>
              {groups.size > 1 && <div className="lib-head"><span className="lib-dot" />{g || "Unsorted"}<span className="muted small">{ms.length}</span></div>}
              <div className="list">
                {ms.map((m) => (
                  <div key={m.id}>
                    <FileIcon kind={m.kind} />
                    <span className="grow" style={{ cursor: "pointer" }} onClick={() => setView(m)}>
                      <b>{m.name}</b>
                      <span className="muted small">{[fmtSize(m.size), fmtDate(m.created_at, false), isAdmin && usage[m.id]?.length ? `in: ${usage[m.id].join(", ")}` : ""].filter(Boolean).join(" · ")}</span>
                    </span>
                    <button className="icon-btn" title="View" onClick={() => setView(m)}>{Icon.eye}</button>
                    {isAdmin && <HoldButton className="icon" title={`Hold to delete “${m.name}” (it disappears from all lessons)`} onConfirm={async () => {
                      try { await deleteMaterial(m); toast("Deleted"); load(); } catch (e: any) { toast(e.message); }
                    }}>{Icon.trash}</HoldButton>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {view && <FileViewer m={view} onClose={() => setView(null)} />}
      {linkOpen && (
        <Modal title="Add a link" onClose={() => setLinkOpen(false)}
          foot={<><button className="btn quiet sm" onClick={() => setLinkOpen(false)}>Cancel</button>
            <button className="btn fill sm" onClick={async () => {
              if (!link.url) return;
              try { await addLink(link.name, link.url, link.folder, course); setLinkOpen(false); setLink({ name: "", url: "", folder: "" }); load(); } catch (e: any) { toast(e.message); }
            }}>Add</button></>}>
          <div className="stack">
            <label className="f">Title<input className="input" value={link.name} onChange={(e) => setLink({ ...link, name: e.target.value })} /></label>
            <label className="f">URL<span className="hint">Google Docs / Slides / Sheets / Drive open right inside the platform — set sharing to “Anyone with the link”.</span><input className="input" placeholder="https://" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} /></label>
            <label className="f">Folder<input className="input" list="folders" value={link.folder} onChange={(e) => setLink({ ...link, folder: e.target.value })} /></label>
          </div>
        </Modal>
      )}
    </div>
  );
}
