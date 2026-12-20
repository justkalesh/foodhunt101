// Forgiving search for stalls: matches word starts and small typos ("panner" finds paneer),
// and suggests how to finish what's being typed.

/** Lower case, no accents or punctuation, single spaces */
export const normalise = (text: string) =>
  text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’`]/g, '').replace(/[^a-z0-9₹ ]+/g, ' ').replace(/\s+/g, ' ').trim();

const words = (text: string) => normalise(text).split(' ').filter(Boolean);

/** Edit distance, giving up once it's above `max` */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, row[j]);
    }
    if (best > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

// Short words must match exactly. Longer ones may have one or two mistakes.
const allowed = (word: string) => (word.length >= 7 ? 2 : word.length >= 4 ? 1 : 0);

/**
 * How well one typed word matches one word in a stall's text. 0 means no match.
 * Exact 10, start of a word 8, inside a word 5, typo 3 or 2.
 */
function wordScore(typed: string, word: string): number {
  if (word === typed) return 10;
  if (word.startsWith(typed)) return 8;
  if (typed.length >= 3 && word.includes(typed)) return 5;
  const max = allowed(typed);
  if (!max) return 0;
  // Compare with the start of longer words too, so "panee" still finds "paneer"
  const d = Math.min(distance(typed, word, max), word.length > typed.length ? distance(typed, word.slice(0, typed.length), max) : max + 1);
  return d === 0 ? 8 : d <= max ? (d === 1 ? 3 : 2) : 0;
}

export interface Fields { name: string; other: string; dishes: string }

/**
 * Score a stall against the whole query. Every typed word has to match something.
 * Name matches count more than cuisine or origin, which count more than dishes. 0 means no match.
 */
export function score(query: string, fields: Fields): number {
  const typed = words(query);
  if (!typed.length) return 1;
  const parts: [string[], number][] = [[words(fields.name), 3], [words(fields.other), 2], [words(fields.dishes), 1]];
  let total = 0;
  for (const t of typed) {
    let best = 0;
    for (const [list, weight] of parts) for (const w of list) best = Math.max(best, wordScore(t, w) * weight);
    if (!best) return 0;
    total += best;
  }
  // A name that starts with the whole query goes to the top
  if (normalise(fields.name).startsWith(normalise(query))) total += 40;
  return total;
}

/** Ways to finish the last word being typed, most useful first */
export function completions(query: string, vocabulary: string[], limit = 1): string[] {
  const typed = normalise(query);
  const last = typed.split(' ').pop() || '';
  if (typed.length < 2 || /\s$/.test(query)) return [];
  // Already a full name or dish: nothing to add
  if (vocabulary.some(phrase => normalise(phrase) === typed)) return [];
  const seen = new Set<string>();
  const found: string[] = [];
  for (const phrase of vocabulary) {
    const p = normalise(phrase);
    // Finish the whole query if a phrase starts with it ("paneer ti" → "paneer tikka"),
    // otherwise finish just the last word
    const hit = p.startsWith(typed) && p !== typed ? p.slice(typed.length)
      : last.length >= 2 ? p.split(' ').find(w => w.startsWith(last) && w !== last)?.slice(last.length) : undefined;
    if (hit && !seen.has(hit)) { seen.add(hit); found.push(hit); if (found.length >= limit) break; }
  }
  return found;
}

/** The closest known word for each typed word, when the query finds nothing */
export function correction(query: string, vocabulary: string[]): string | null {
  const known = Array.from(new Set(vocabulary.flatMap(words)));
  let changed = false;
  const fixed = words(query).map(t => {
    if (known.includes(t)) return t;
    let best = t, bestD = Math.max(1, allowed(t)) + 1;
    for (const w of known) {
      const d = distance(t, w, bestD - 1);
      if (d < bestD) { best = w; bestD = d; }
    }
    if (best !== t) changed = true;
    return best;
  });
  return changed ? fixed.join(' ') : null;
}
