import { PARTICLES, graphemeCount, stripPunctuation, startsWithOrphanSign } from "./grapheme.js";
import { MAX_TOKENS, assertTextBounds, assertProfileValue } from "./limits.js";
export interface ReflowOptions { maxGraphemesPerLine: number; maxLines: number; }

function breakBonus(last: string, first: string): number {
  let bonus = 0;
  if (/[.,;:!?…—–]["”’)]?$/.test(last)) bonus += 6;
  if (PARTICLES.has(stripPunctuation(last))) bonus += 3;
  if (PARTICLES.has(stripPunctuation(first))) bonus -= 4;
  return bonus;
}
export function assertReflowOptions(o: ReflowOptions): void {
  assertProfileValue(o.maxGraphemesPerLine, "max-line", 1, 200);
  assertProfileValue(o.maxLines, "max-lines", 1, 20);
}
/** Only break at existing ordinary spaces; never insert a space inside a word.
 * Existing speaker/markup formatting is kept untouched, or rejected if it does not fit.
 * Impossible layouts fail explicitly; no silent overflow. */
export function breakLines(text: string, o: ReflowOptions): string[] {
  assertReflowOptions(o); assertTextBounds(text);
  if (!text.trim()) return [];
  if (text.split(/[ \t\n]+/u).some(startsWithOrphanSign)) throw new Error("Orphaned signs require manual source correction");
  const before = text.split("\n");
  // Treat existing line breaks (speaker and manually timed lines), markup, and unusual
  // whitespace conservatively. Keep exact text intact if it already fits.
  if (before.length <= o.maxLines && before.every(l => graphemeCount(l) <= o.maxGraphemesPerLine)) return before;
  if (/(?:^|\n)\s*[-–—]\s|<|>|\{|\}|\\/u.test(text)) throw new Error("Styled or speaker-separated cue needs manual reflow");
  if (/[^ \n]\s{2,}|[^\S \n]|^\s|\s$/u.test(text)) throw new Error("Nonstandard spacing requires manual reflow");
  const words = text.split(/[ \n]/u).filter(Boolean);
  if (words.length > MAX_TOKENS) throw new Error("Cue exceeds token limit");
  if (words.some(startsWithOrphanSign)) throw new Error("Orphaned signs require manual source correction");
  const widths = words.map(graphemeCount);
  if (widths.some(w => w > o.maxGraphemesPerLine)) throw new Error("A word exceeds the line limit; refusing to split it");
  if (words.length === 0) return [];
  const n = words.length;
  const prefix = [0];
  for (const w of widths) prefix.push(prefix.at(-1)! + w);
  const width = (i: number, j: number) => prefix[j] - prefix[i] + j - i - 1;
  // Greedy longest feasible prefixes yield the minimum possible line count
  // for positive-width word tokens. Balance that count only: avoid repeated DP.
  let count=1, current=0;
  for (const w of widths) {
    if(current && current+1+w>o.maxGraphemesPerLine){count++;current=w;}
    else current+=(current?1:0)+w;
  }
  if(count>o.maxLines) throw new Error("Text cannot fit requested caption line limits without changing wording or timing");
  {
    const ideal = (prefix[n] + n - count) / count;
    const dp: number[][] = Array.from({length:count+1},()=>Array(n+1).fill(Infinity));
    const parents: number[][] = Array.from({length:count+1},()=>Array(n+1).fill(-1));
    dp[0][0] = 0;
    for (let l = 1; l <= count; l++) for (let j = l; j <= n; j++) {
      for (let i = j-1; i >= l-1; i--) {
        const w = width(i,j);
        if (w > o.maxGraphemesPerLine) break;
        if (!Number.isFinite(dp[l-1][i])) continue;
        const cost = dp[l-1][i] + (w-ideal)**2 - (j<n ? breakBonus(words[j-1],words[j])*4 : 0);
        if(cost<dp[l][j]) { dp[l][j]=cost; parents[l][j]=i; }
      }
    }
    if (!Number.isFinite(dp[count][n])) throw new Error("No feasible line layout");
    const result:string[]=[]; let j=n;
    for(let l=count;l>=1;l--) {const i=parents[l][j]; result.unshift(words.slice(i,j).join(" ")); j=i;}
    return result;
  }
}
export function reflowText(text:string,o:ReflowOptions):string{return breakLines(text,o).join("\n");}
/** Source-preserving compatibility utility: splits only on single ordinary spaces. */
export function splitTextBalanced(text:string,parts:number):string[]{
  assertTextBounds(text); assertProfileValue(parts,"parts",1,20);
  if (/[\n\t\r]| {2,}|^ | $/u.test(text)) throw new Error("Unsupported spacing for balanced split");
  const words=text.split(" "); if (words.length>MAX_TOKENS) throw new Error("Cue exceeds token limit");
  const chunks:string[]=[];
  const n=Math.min(parts,words.length);
  const weights=words.map(graphemeCount);
  const total=weights.reduce((a,b)=>a+b,0);
  let offset=0,assigned=0;
  for(let p=1;p<=n;p++){
    const last=words.length-(n-p);
    let end=offset+1, sum=assigned+weights[offset];
    const target=total*p/n;
    while(end<last && (p===n || Math.abs(sum+weights[end]-target)<=Math.abs(sum-target))) sum+=weights[end++];
    chunks.push(words.slice(offset,end).join(" "));
    offset=end;assigned=sum;
  }
  return chunks;
}
