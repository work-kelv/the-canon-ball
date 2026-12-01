import { type PlaceInfo, places } from './geography';

/**
 * Client-side search over the map's places (232, bundled with the page). Ranked so that what people
 * usually mean comes first: the ancient name, then the modern name and country, then the dictionary
 * note. A one-letter slip in a name of five letters or more is forgiven ("Jerusalm", "Bethlehm").
 */

export interface PlaceHit {
  place: PlaceInfo;
  /** Which field matched, to show why a result is listed. */
  field: 'name' | 'modern' | 'country' | 'description';
  /** [start, end) of the match within that field's text, for highlighting (absent for typo matches). */
  span?: [number, number];
}

/** Lower case, no accents or punctuation: "Tel Be'er Sheva" → "tel beer sheva". */
export const normalise = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Position in the original string of a match found in its normalised form (accents and apostrophes removed). */
function spanIn(original: string, q: string): [number, number] | undefined {
  // Normalise character by character, remembering where each kept character came from.
  let m = '';
  const pos: number[] = [];
  for (let j = 0; j < original.length; j++) {
    const x = original[j].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (/[’'`]/.test(x)) continue;
    const c = /^[a-z0-9]$/.test(x) ? x : ' ';
    if (c === ' ' && m.endsWith(' ')) continue;
    m += c;
    pos.push(j);
  }
  const i = m.indexOf(q);
  return i < 0 ? undefined : [pos[i], pos[i + q.length - 1] + 1];
}

/** At most one insertion, deletion or substitution apart. */
function nearlyEqual(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

interface Entry {
  place: PlaceInfo;
  name: string;
  words: string[];
  modern: string;
  country: string;
  description: string;
}
const INDEX: Entry[] = Object.values(places).map((p) => {
  const name = normalise(p.name);
  return {
    place: p,
    name,
    words: name.split(' '),
    modern: normalise(p.modern ?? ''),
    country: normalise(p.modernCountry ?? ''),
    description: normalise(p.description ?? ''),
  };
});

export const PLACE_COUNT = INDEX.length;

export function searchPlaces(query: string, limit = 8): PlaceHit[] {
  const q = normalise(query);
  if (!q) return [];
  const scored: { hit: PlaceHit; score: number }[] = [];
  for (const e of INDEX) {
    const p = e.place;
    let score = 0;
    let hit: PlaceHit | null = null;
    if (e.name.startsWith(q)) {
      score = 100;
      hit = { place: p, field: 'name', span: spanIn(p.name, q) };
    } else if (e.words.some((w) => w.startsWith(q))) {
      score = 85;
      hit = { place: p, field: 'name', span: spanIn(p.name, q) };
    } else if (q.length >= 3 && e.name.includes(q)) {
      score = 70;
      hit = { place: p, field: 'name', span: spanIn(p.name, q) };
    } else if (q.length >= 5 && (nearlyEqual(e.name, q) || e.words.some((w) => w.length >= 5 && nearlyEqual(w, q)))) {
      score = 60;
      hit = { place: p, field: 'name' };
    } else if (e.modern && (q.length >= 3 ? e.modern.includes(q) : (` ${e.modern}`).includes(` ${q}`))) {
      score = e.modern.startsWith(q) ? 50 : 45;
      hit = { place: p, field: 'modern', span: spanIn(p.modern!, q) };
    } else if (e.country && e.country.startsWith(q)) {
      score = 30;
      hit = { place: p, field: 'country', span: spanIn(p.modernCountry!, q) };
    } else if (q.length >= 3 && e.description.includes(q)) {
      score = 15;
      hit = { place: p, field: 'description', span: spanIn(p.description!, q) };
    }
    if (hit) scored.push({ hit, score: score + Math.min(9, Math.log10(1 + p.verseCount) * 3) });
  }
  scored.sort((a, b) => b.score - a.score || a.hit.place.name.localeCompare(b.hit.place.name));
  return scored.slice(0, limit).map((s) => s.hit);
}

/** A short excerpt of `text` around `span`, for showing a description match. */
export function excerpt(text: string, span: [number, number], room = 36): { before: string; match: string; after: string } {
  const [s, e] = span;
  const a = Math.max(0, s - room);
  const b = Math.min(text.length, e + room);
  return {
    before: (a > 0 ? '…' : '') + text.slice(a, s),
    match: text.slice(s, e),
    after: text.slice(e, b) + (b < text.length ? '…' : ''),
  };
}
