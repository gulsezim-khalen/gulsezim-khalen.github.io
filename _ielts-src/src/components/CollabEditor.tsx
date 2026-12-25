import { useEffect, useMemo, useRef, useState } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import Collaboration from "@tiptap/extension-collaboration";
import { Placeholder } from "@tiptap/extensions";
import Image from "@tiptap/extension-image";
import { uploadWritingImage } from "../lib/images";
import * as Y from "yjs";
import { SupabaseYProvider, type Peer } from "../lib/yprovider";
import { Toolbar } from "./RichEditor";
import { wordCount } from "./ui";
import { ACTIONS, comboOf, type Shortcuts } from "../lib/shortcuts";
import { mark } from "../lib/marking";

interface Props {
  docId: string;
  me: { name: string; role: string };
  editable: boolean;          // can type
  highlight?: boolean;        // show yellow/red highlighter (admin)
  onReady?: (api: { editor: Editor; provider: SupabaseYProvider }) => void;
  onWords?: (n: number) => void;
  keys?: Shortcuts;           // the teacher's keyboard shortcuts for marking
}

const COLORS = ["#7c3aa6", "#b2328f", "#2f6f9f", "#c2551f", "#2f7d5b"];

export default function CollabEditor({ docId, me, editable, highlight, onReady, onWords, keys }: Props) {
  const ydoc = useMemo(() => new Y.Doc(), [docId]);
  const providerRef = useRef<SupabaseYProvider | null>(null);
  const [status, setStatus] = useState<"connecting" | "live" | "offline">("connecting");
  const [peers, setPeers] = useState<Peer[]>([]);
  const [saved, setSaved] = useState<Date | null>(null);
  const [words, setWords] = useState(0);
  const [uploading, setUploading] = useState(0);
  const edRef = useRef<Editor | null>(null);
  const keysRef = useRef(keys); keysRef.current = keys;
  async function addImages(files: File[]) {
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return false;
    for (const f of imgs) {
      setUploading((n) => n + 1);
      try { const src = await uploadWritingImage(f); edRef.current?.chain().focus().setImage({ src, alt: f.name }).run(); }
      catch (e: any) { alert(e.message ?? "Couldn't upload the picture"); }
      finally { setUploading((n) => n - 1); }
    }
    return true;
  }

  const editor = useEditor({
    editable,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({ undoRedo: false, link: { openOnClick: false } }),
      Highlight.configure({ multicolor: true }),
      Collaboration.configure({ document: ydoc }),
      Placeholder.configure({ placeholder: editable ? "Start writing your answer here…" : "" }),
      Image.configure({ inline: false, resize: { enabled: editable, directions: ["top-left", "top-right", "bottom-left", "bottom-right"], minWidth: 80, minHeight: 40, alwaysPreserveAspectRatio: true } }),
    ],
    editorProps: {
      handleKeyDown: (_v, e) => {
        const k = keysRef.current, c = k && comboOf(e), a = c && ACTIONS.find((x) => k![x.id] === c);
        if (!a || !edRef.current) return false;
        e.preventDefault(); mark(edRef.current, a.id); return true;
      },
      handlePaste: (_v, e) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.some((x) => x.type.startsWith("image/"))) { addImages(f); return true; } return false; },
      handleDrop: (_v, e) => { const f = [...((e as DragEvent).dataTransfer?.files ?? [])]; if (f.some((x) => x.type.startsWith("image/"))) { e.preventDefault(); addImages(f); return true; } return false; },
    },
    onUpdate: ({ editor }) => { const n = wordCount(editor.getText()); setWords(n); onWords?.(n); },
  }, [ydoc]);

  useEffect(() => { editor?.setEditable(editable); edRef.current = editor; }, [editable, editor]);

  // keep each picture's on-screen size in step with its saved width (after S/M/L/Full, a drag, or a teammate's change)
  useEffect(() => {
    if (!editor) return;
    const sync = () => {
      editor.state.doc.descendants((n, pos) => {
        if (n.type.name !== "image") return;
        const dom = editor.view.nodeDOM(pos) as HTMLElement | null;
        const img = dom?.tagName === "IMG" ? (dom as HTMLImageElement) : dom?.querySelector?.("img");
        if (!img) return;
        const w = n.attrs.width ? `${n.attrs.width}px` : "";
        if (img.style.width !== w) { img.style.width = w; img.style.height = "auto"; }
      });
    };
    sync();
    editor.on("transaction", sync);
    return () => { editor.off("transaction", sync); };
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    const color = COLORS[me.name.length % COLORS.length];
    const p = new SupabaseYProvider(ydoc, docId, { ...me, color }, !editable && !highlight);
    p.getHtml = () => ({ html: editor.getHTML(), words: wordCount(editor.getText()) });
    p.onStatus = setStatus;
    p.onPeers = setPeers;
    p.onSaved = setSaved;
    providerRef.current = p;
    const t = setTimeout(() => {
      const n = wordCount(editor.getText()); setWords(n); onWords?.(n);
      onReady?.({ editor, provider: p });
    }, 50);
    return () => { clearTimeout(t); p.destroy(); providerRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, docId]);

  const others = peers.filter((x) => !(x.name === me.name && x.role === me.role));
  return (
    <div className="stack">
      <div className="doc-status">
        <span className="row" style={{ gap: 7 }}><span className={`dot ${status === "live" ? "live" : ""}`} />
          {status === "live" ? "Live" : status === "connecting" ? "Connecting…" : "Offline – changes will sync when back"}</span>
        <span>{words} words</span>
        {saved && <span>Saved {saved.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>}
        <span className="spacer" />
        {others.length > 0 && <span className="row" style={{ gap: 8 }}>
          <span className="peers">{others.map((o) => <span key={o.key} style={{ background: o.color }} title={`${o.name} (${o.role})`}>{o.name.slice(0, 1).toUpperCase()}</span>)}</span>
          <span>{others.map((o) => o.name).join(", ")} {others.length > 1 ? "are" : "is"} here</span>
        </span>}
      </div>
      <div className="paper">
        {(editable || highlight) && <Toolbar editor={editor} highlight={highlight} onImage={editable ? addImages : undefined} uploading={uploading > 0} keys={keys} />}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
