/**
 * Grapheme-cluster-safe text handling.
 *
 * Malayalam is an abugida: what a reader sees as one character
 * (ക്ഷ, സ്ത്രീ, ൻ, ി attached to its base) is several Unicode code
 * points. Splitting by code unit or code point tears conjuncts,
 * chillu letters and ZWJ sequences apart and produces unreadable
 * captions. Everything in this kit therefore measures and cuts text
 * in grapheme clusters via Intl.Segmenter (UAX #29).
 */

const segmenter = new Intl.Segmenter("ml", { granularity: "grapheme" });

export function graphemes(text: string): string[] {
  return [...segmenter.segment(text)].map((s) => s.segment);
}

export function graphemeCount(text: string): number {
  let n = 0;
  for (const _ of segmenter.segment(text)) n++;
  return n;
}

/** Slice by grapheme indices; never splits a cluster. */
export function graphemeSlice(text: string, start: number, end?: number): string {
  return graphemes(text).slice(start, end).join("");
}

/** Visible graphemes: clusters excluding whitespace. */
export function visibleGraphemeCount(text: string): number {
  return graphemes(text).filter((g) => !/^\s+$/u.test(g)).length;
}

const MALAYALAM = /[\u0D00-\u0D7F]/u;
const LATIN = /[A-Za-z]/u;

export function hasMalayalam(text: string): boolean {
  return MALAYALAM.test(text);
}
export function hasLatin(text: string): boolean {
  return LATIN.test(text);
}

/**
 * A line must never start with a dependent sign: a Malayalam vowel
 * sign (ാ ി ീ ു ൂ ൃ െ േ ൈ ൊ ോ ൗ), virama (്), anusvara/visarga,
 * a chillu modifier, ZWJ/ZWNJ, or any combining mark. Such a start
 * means a cluster was torn apart upstream.
 */
const ORPHAN_START =
  /^[\u0D00-\u0D03\u0D3B-\u0D4D\u0D57\u0D62\u0D63\u200C\u200D]/u;
const COMBINING_START = /^\p{M}/u;

export function startsWithOrphanSign(line: string): boolean {
  const content = line.trimStart().replace(/^[“"'‘’(\[]+/u, "");
  const first = graphemes(content)[0];
  if (!first) return false;
  return ORPHAN_START.test(first) || COMBINING_START.test(first);
}

export function hasReplacementChar(text: string): boolean {
  return text.includes("\uFFFD");
}

/** Malayalam function words that read best attached to the preceding phrase. */
export const PARTICLES = new Set([
  "ആണ്", "ആയിരുന്നു", "ആകും", "അല്ല", "എന്ന്", "എന്നാൽ", "പക്ഷേ",
  "അതുകൊണ്ട്", "അപ്പോൾ", "പിന്നെ", "കൂടാതെ", "എന്നിട്ട്", "എങ്കിലും",
  "മാത്രം", "പോലും", "തന്നെ", "വരെ", "ശേഷം", "മുമ്പ്", "കൊണ്ട്",
  "വേണ്ടി", "കുറിച്ച്", "നിന്ന്", "ലേക്ക്", "ഉണ്ട്", "ഇല്ല", "വേണം",
]);

export function stripPunctuation(word: string): string {
    return word.replace(/^[“”"'‘’(\[]+|[“”"'‘’)\].,;:!?…—–-]+$/gu, "");
}
