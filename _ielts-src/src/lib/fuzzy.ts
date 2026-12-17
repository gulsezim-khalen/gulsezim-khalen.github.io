// Search that forgives typos: "discusion" finds "Discussion Essay", "vocabluary" finds "Vocabulary".
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9а-яёәіңғүұқөһ\s]/g, " ");

function close(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

/** True when every word of the query is in the text, allowing 1 typo (2 for long words) and word starts. */
export function fuzzyMatch(query: string, text: string) {
  const q = norm(query).split(/\s+/).filter(Boolean);
  if (!q.length) return true;
  const t = norm(text);
  const words = t.split(/\s+/).filter(Boolean);
  return q.every((w) => {
    if (t.includes(w)) return true;
    if (w.length < 4) return false;
    const max = w.length >= 8 ? 2 : 1;
    return words.some((x) => close(w, x, max) || (x.length > w.length && close(w, x.slice(0, w.length), max)));
  });
}
