import { PARTICLES, graphemeCount, graphemeSlice, stripPunctuation } from "./grapheme.js";

export interface ReflowOptions {
  maxGraphemesPerLine: number;
  maxLines: number;
}

interface Token {
  text: string;
  /** Visible graphemes including a following space when joined. */
  width: number;
}

/**
 * Tokenise into words. English words in mixed Manglish text stay
 * intact; a single word longer than a whole line is split only at
 * grapheme-cluster boundaries (never inside a conjunct/chillu/ZWJ
 * sequence), as a last resort.
 */
function tokenize(text: string, maxPerLine: number): Token[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const tokens: Token[] = [];
  for (const word of words) {
    const width = graphemeCount(word);
    if (width <= maxPerLine) {
      tokens.push({ text: word, width });
    } else {
      for (let i = 0; i < width; i += maxPerLine) {
        const chunk = graphemeSlice(word, i, i + maxPerLine);
        tokens.push({ text: chunk, width: graphemeCount(chunk) });
      }
    }
  }
  return tokens;
}

function breakBonus(lastWordOfLine: string, firstWordOfNext: string): number {
  let bonus = 0;
  if (/[.,;:!?…—–]["”’)]?$/.test(lastWordOfLine)) bonus += 6; // clause boundary
  if (PARTICLES.has(stripPunctuation(lastWordOfLine))) bonus += 3; // phrase-final particle
  if (PARTICLES.has(stripPunctuation(firstWordOfNext))) bonus -= 4; // don't strand a particle
  return bonus;
}

/**
 * Break text into balanced lines of at most `maxGraphemesPerLine`
 * graphemes, preferring at most `maxLines` lines.
 *
 * Dynamic programming over word tokens: cost penalises overflow
 * heavily, then line-length imbalance against the ideal balanced
 * width, and rewards breaks at punctuation / Malayalam particles.
 * Deterministic: ties resolve to the earliest break.
 */
export function breakLines(text: string, options: ReflowOptions): string[] {
  const { maxGraphemesPerLine: maxPerLine, maxLines } = options;
  const tokens = tokenize(text, maxPerLine);
  if (tokens.length === 0) return [];

  const totalWidth = tokens.reduce((sum, t) => sum + t.width, 0) + tokens.length - 1;
  const lineCount = Math.max(1, Math.min(maxLines, Math.ceil(totalWidth / maxPerLine) || 1));
  // If the text cannot fit in maxLines at all, use as many lines as needed;
  // cue splitting (fix mode) is responsible for enforcing the line cap.
  const lines = totalWidth > maxPerLine * maxLines
    ? Math.ceil(totalWidth / maxPerLine)
    : lineCount;
  const ideal = totalWidth / lines;

  const n = tokens.length;
  // width(i,j): graphemes of tokens[i..j) joined with spaces.
  const prefix = [0];
  for (const t of tokens) prefix.push(prefix[prefix.length - 1] + t.width);
  const width = (i: number, j: number) => prefix[j] - prefix[i] + (j - i - 1);

  const INF = Number.POSITIVE_INFINITY;
  // dp[l][j] = min cost to lay out first j tokens in l lines.
  const dp: number[][] = Array.from({ length: lines + 1 }, () => Array(n + 1).fill(INF));
  const parent: number[][] = Array.from({ length: lines + 1 }, () => Array(n + 1).fill(-1));
  dp[0][0] = 0;
  for (let l = 1; l <= lines; l++) {
    for (let j = l; j <= n; j++) {
      for (let i = l - 1; i < j; i++) {
        if (dp[l - 1][i] === INF) continue;
        const w = width(i, j);
        const overflow = Math.max(0, w - maxPerLine);
        let cost = dp[l - 1][i] + overflow * overflow * 100 + (w - ideal) ** 2;
        if (j < n) cost -= breakBonus(tokens[j - 1].text, tokens[j].text) * 4;
        if (cost < dp[l][j] - 1e-9) {
          dp[l][j] = cost;
          parent[l][j] = i;
        }
      }
    }
  }

  const result: string[] = [];
  let j = n;
  for (let l = lines; l >= 1; l--) {
    const i = parent[l][j];
    if (i < 0) break;
    result.unshift(tokens.slice(i, j).map((t) => t.text).join(" "));
    j = i;
  }
  return result.length ? result : [text.trim()];
}

export function reflowText(text: string, options: ReflowOptions): string {
  return breakLines(text, options).join("\n");
}

/**
 * Split text into `parts` chunks at word boundaries, balanced by
 * grapheme count. Used to split an over-long cue across its timing.
 */
export function splitTextBalanced(text: string, parts: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (parts <= 1 || words.length <= 1) return [words.join(" ")];
  const total = words.reduce((s, w) => s + graphemeCount(w), 0);
  const target = total / parts;
  const chunks: string[] = [];
  let current: string[] = [];
  let currentWidth = 0;
  for (let i = 0; i < words.length; i++) {
    const w = graphemeCount(words[i]);
    const remainingWords = words.length - i;
    const remainingChunks = parts - chunks.length;
    if (
      current.length > 0 &&
      chunks.length < parts - 1 &&
      currentWidth + w > target &&
      remainingWords >= remainingChunks
    ) {
      chunks.push(current.join(" "));
      current = [];
      currentWidth = 0;
    }
    current.push(words[i]);
    currentWidth += w;
  }
  if (current.length) chunks.push(current.join(" "));
  return chunks;
}
