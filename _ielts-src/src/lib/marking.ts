import type { Editor } from "@tiptap/react";
import type { MarkAction } from "./shortcuts";

export const HL = { yellow: "#fde68a", red: "#fca5a5", green: "#bbf7d0" };

/** The word around the cursor, or null between words. */
function wordAt(editor: Editor): { from: number; to: number } | null {
  const { $from } = editor.state.selection;
  if (!$from.parent.isTextblock) return null;
  const text = $from.parent.textBetween(0, $from.parent.content.size, undefined, "\ufffc"), at = $from.parentOffset;
  const inWord = (i: number) => i >= 0 && i < text.length && /[\p{L}\p{N}'’-]/u.test(text[i]);
  let a = at, b = at;
  while (inWord(a - 1)) a--;
  while (inWord(b)) b++;
  return a === b ? null : { from: $from.start() + a, to: $from.start() + b };
}

/**
 * Put a mark on the selected text, or on the word at the cursor; the same action again takes it off.
 * The cursor then stands after the text, and what is typed next is plain, so a correction can be written straight away.
 */
export function mark(editor: Editor, action: MarkAction) {
  const sel = editor.state.selection;
  let { from, to } = sel;
  if (sel.empty) {
    // right after marking a phrase the cursor is at its end: the same key undoes the whole phrase
    const kinds = action === "strike" ? ["strike"] : action === "clear" || action === "cross" ? ["strike", "highlight"] : ["highlight"];
    let span: { from: number; to: number } | null = null;
    sel.$from.parent.descendants((n, pos) => {
      if (!n.isText || !n.marks.some((m) => kinds.includes(m.type.name))) return;
      const a = sel.$from.start() + pos, b = a + n.nodeSize;
      if (span && span.to === a && span.to < from) span.to = b;
      else if (!span || span.to < from) span = { from: a, to: b };
    });
    const hit = span as { from: number; to: number } | null;
    const r = hit && hit.from <= from && hit.to >= from ? hit : wordAt(editor);
    if (!r) return;
    ({ from, to } = r);
  }
  const keep = sel.empty && action !== "clear" ? Math.max(sel.from, to) : to;
  const c = editor.chain().focus().setTextSelection({ from, to });
  const struck = rangeHas(editor, from, to, "strike"), red = rangeHas(editor, from, to, "highlight", HL.red);
  if (action === "strike") (struck ? c.unsetStrike() : c.setStrike());
  else if (action === "cross") (struck && red ? c.unsetStrike().unsetHighlight() : c.setStrike().setHighlight({ color: HL.red }));
  else if (action === "clear") c.unsetStrike().unsetHighlight();
  else rangeHas(editor, from, to, "highlight", HL[action]) ? c.unsetHighlight() : c.setHighlight({ color: HL[action] });
  c.setTextSelection(keep).command(({ tr }) => { tr.setStoredMarks([]); return true; }).run();
}

/** Is all the text between two places marked this way? */
function rangeHas(editor: Editor, from: number, to: number, type: string, color?: string) {
  let any = false, all = true;
  editor.state.doc.nodesBetween(from, to, (n) => {
    if (!n.isText) return;
    any = true;
    if (!n.marks.some((m) => m.type.name === type && (!color || m.attrs.color === color))) all = false;
  });
  return any && all;
}
