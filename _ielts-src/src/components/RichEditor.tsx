import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { Placeholder } from "@tiptap/extensions";
import { useEffect } from "react";

export const HL = { yellow: "#fde68a", red: "#fca5a5", green: "#bbf7d0" };

export function Toolbar({ editor, highlight, onImage, uploading }: { editor: Editor | null; highlight?: boolean; onImage?: (files: File[]) => unknown; uploading?: boolean }) {
  if (!editor) return null;
  const b = (label: string, on: boolean, run: () => void, title?: string) => (
    <button type="button" className={on ? "on" : ""} title={title ?? label} onMouseDown={(e) => { e.preventDefault(); run(); }}>{label}</button>
  );
  const c = () => editor.chain().focus();
  // colour the selected text and collapse the selection, so the colour is visible straight away
  const paint = (color: string) => { const to = editor.state.selection.to; c().toggleHighlight({ color }).setTextSelection(to).run(); };
  const addLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL", prev ?? "https://");
    if (url === null) return;
    if (!url) c().unsetLink().run(); else c().extendMarkRange("link").setLink({ href: url }).run();
  };
  return (
    <div className="ed-bar">
      {b("B", editor.isActive("bold"), () => c().toggleBold().run(), "Bold")}
      {b("I", editor.isActive("italic"), () => c().toggleItalic().run(), "Italic")}
      {b("U", editor.isActive("underline"), () => c().toggleUnderline().run(), "Underline")}
      <span className="sep" />
      {b("H2", editor.isActive("heading", { level: 2 }), () => c().toggleHeading({ level: 2 }).run(), "Heading")}
      {b("H3", editor.isActive("heading", { level: 3 }), () => c().toggleHeading({ level: 3 }).run(), "Subheading")}
      {b("•", editor.isActive("bulletList"), () => c().toggleBulletList().run(), "Bullet list")}
      {b("1.", editor.isActive("orderedList"), () => c().toggleOrderedList().run(), "Numbered list")}
      {b("❝", editor.isActive("blockquote"), () => c().toggleBlockquote().run(), "Quote")}
      {b("🔗", editor.isActive("link"), addLink, "Link")}
      {onImage && <>
        <span className="sep" />
        <button type="button" className="img-btn" title="Insert a picture (chart, table, diagram) — you can also paste or drop it"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => ((e.currentTarget.nextElementSibling as HTMLInputElement | null)?.click())}>🖼 Picture</button>
        <input type="file" accept="image/*" multiple hidden onChange={(e) => { onImage([...(e.target.files ?? [])]); e.target.value = ""; }} />
        {uploading && <span className="uploading">Uploading…</span>}
        {editor.isActive("image") && <>
          <span className="sep" />
          <span className="uploading">Size:</span>
          {([["S", 0.3], ["M", 0.5], ["L", 0.75], ["Full", 1]] as const).map(([l, f]) => (
            <button key={l} type="button" title={`${Math.round(f * 100)}% of the page width`} onMouseDown={(e) => {
              e.preventDefault();
              const w = (editor.view.dom as HTMLElement).clientWidth - 110;
              editor.chain().focus().updateAttributes("image", { width: Math.round(w * f), height: null }).run();
            }}>{l}</button>
          ))}
        </>}
      </>}
      {highlight && <>
        <span className="sep" />
        <button type="button" title="Highlight yellow" className={editor.isActive("highlight", { color: HL.yellow }) ? "on" : ""}
          onMouseDown={(e) => { e.preventDefault(); paint(HL.yellow); }}>
          <span className="sw" style={{ background: HL.yellow }} /></button>
        <button type="button" title="Highlight red" className={editor.isActive("highlight", { color: HL.red }) ? "on" : ""}
          onMouseDown={(e) => { e.preventDefault(); paint(HL.red); }}>
          <span className="sw" style={{ background: HL.red }} /></button>
        <button type="button" title="Highlight green (praise)" className={editor.isActive("highlight", { color: HL.green }) ? "on" : ""}
          onMouseDown={(e) => { e.preventDefault(); paint(HL.green); }}>
          <span className="sw" style={{ background: HL.green }} /></button>
        <button type="button" title="Remove highlight" onMouseDown={(e) => { e.preventDefault(); { const to = editor.state.selection.to; c().unsetHighlight().setTextSelection(to).run(); } }}>⌫</button>
      </>}
    </div>
  );
}

/** Simple rich-text editor for lesson notes / task instructions (stored as HTML). */
export default function RichEditor({ value, onChange, placeholder }: { value: string; onChange: (html: string) => void; placeholder?: string }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({ placeholder: placeholder ?? "Write here…" }),
    ],
    content: value || "",
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });
  useEffect(() => {
    if (editor && value !== editor.getHTML() && !editor.isFocused) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [value, editor]);
  return (
    <div className="ed-wrap">
      <Toolbar editor={editor} highlight />
      <EditorContent editor={editor} />
    </div>
  );
}
