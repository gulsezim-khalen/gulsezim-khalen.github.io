// Pronunciation + dictionary helpers for vocabulary lists.

export interface Lookup { ipa: string; audio_uk: string; audio_us: string; example: string }

/** Free English dictionary (dictionaryapi.dev): IPA, UK/US recordings, an example sentence. */
export async function lookupWord(word: string): Promise<Lookup | null> {
  const w = word.trim().toLowerCase();
  if (!w) return null;
  try {
    const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(w)}`);
    if (!r.ok) return null;
    const data = await r.json();
    const phon = data.flatMap((e: any) => e.phonetics ?? []);
    const audio = (tag: string) => phon.find((p: any) => p.audio && p.audio.includes(`-${tag}.mp3`))?.audio ?? "";
    const ipa = data[0]?.phonetic || phon.find((p: any) => p.text)?.text || "";
    const example = data.flatMap((e: any) => e.meanings ?? []).flatMap((m: any) => m.definitions ?? []).find((d: any) => d.example)?.example ?? "";
    return { ipa, audio_uk: audio("uk"), audio_us: audio("us"), example };
  } catch { return null; }
}

let voices: SpeechSynthesisVoice[] = [];
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  const load = () => { voices = window.speechSynthesis.getVoices(); };
  load(); window.speechSynthesis.onvoiceschanged = load;
}

/** Say a word: real recording if we have one, otherwise the browser's voice. */
export function speak(text: string, accent: "uk" | "us", recording?: string, rate = 0.9) {
  if (recording) { new Audio(recording).play().catch(() => speak(text, accent, undefined, rate)); return; }
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  const lang = accent === "uk" ? "en-GB" : "en-US";
  u.lang = lang; u.rate = rate;
  const v = voices.find((x) => x.lang === lang && /Google|Natural|Siri|Daniel|Samantha/i.test(x.name)) ?? voices.find((x) => x.lang === lang);
  if (v) u.voice = v;
  window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
}

/** Parse pasted lines like "word — translation", "word - translation", "word: translation" or tab-separated. */
export function parseList(text: string) {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const parts = l.split(/\t|\s[—–]\s|\s-\s|:\s|=\s/).map((x) => x.trim()).filter(Boolean);
    return { word: parts[0] ?? l, translation: parts[1] ?? "", translation_kk: parts[2] ?? "" };
  });
}

/** Free machine translation (MyMemory) for the personal dictionary: English → Russian / Kazakh. */
/**
 * Translate an English word or phrase: the main translation plus up to two dictionary
 * meanings (e.g. "привет; здороваться, приветствие"). Falls back to MyMemory.
 */
export async function translate(word: string, to: "ru" | "kk") {
  const w = word.trim();
  if (!w) return "";
  try {
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${to}&dt=t&dt=bd&q=${encodeURIComponent(w)}`);
    const d = await r.json();
    const main: string = (d?.[0] ?? []).map((x: any) => x?.[0] ?? "").join("").trim();
    const extra: string[] = (d?.[1] ?? []).flatMap((pos: any) => (pos?.[1] ?? []).slice(0, 2));
    const all = [main, ...extra].map((x) => x.replace(/[!.]+$/, "").trim()).filter((x, i, arr) => x && x.toLowerCase() !== w.toLowerCase() && arr.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
    if (all.length) return all.slice(0, 3).join(", ");
  } catch { /* try the next service */ }
  try {
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(w)}&langpair=en|${to}`);
    const d = await r.json();
    const t: string = d?.responseData?.translatedText ?? "";
    return t && t.toLowerCase() !== w.toLowerCase() && !/MYMEMORY|INVALID/i.test(t) ? t : "";
  } catch { return ""; }
}

export const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
