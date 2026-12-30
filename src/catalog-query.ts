/** Structured discovery and bounded evidence for the existing versioned catalog. */
import {withVerifiedFontSet,type VerifiedFontSet} from "./font-integrity.js";
import { loadCatalog, type Catalog, type CatalogKind, type FontRecord, type TitleRecord } from "./catalog.js";
import { fixedNativeTitleAxes, type FixedNativeAxis } from "./native-variation.js";
import { checkShapedWidth, type ShapeReport } from "./shape.js";
import { VERTICAL_720, VERTICAL_1080 } from "./assgen.js";
import type { FontWeight } from "./typography.js";
import type { SubtitleDocument } from "./types.js";

export interface CatalogFilter {
  kind?: CatalogKind;
  family?: string;
  license?: string;
  weight?: FontWeight;
  use?: string;
  genre?: string;
  query?: string;
}

export interface CatalogEntry {
  kind: CatalogKind;
  id: string;
  family: string;
  weight: FontWeight | null;
  weights: FontWeight[];
  axes: FontRecord["axes"];
  capabilities: FontRecord["capabilities"];
  fixedNativeAxes: FixedNativeAxis[];
  arbitraryNativeAxisOverrides: false;
  use: string;
  genre: string | null;
  description: string;
  command: string | null;
  provenance: {
    declaredLicense: string;
    declaredLicenseOptions: string | null;
    upstream: string;
    authorUpstream: string | null;
    licensePath: string;
    assets: ReadonlyArray<FontRecord["files"][number]>;
    declaredLicenseSha256: string | null;
    licenseSource: string | null;
    releaseVersion: string | null;
    /** A declaration, not an independent upstream license audit. */
    status: "catalog-declared";
  };
  coverage: { status: "unmeasured"; scope: "no submitted text checked"; priorCorpus: FontRecord["coverage"] | null };
}

const canonical = (s: string) => s.normalize("NFC").toLowerCase().trim();
const knownKinds = ["font", "caption", "title"] as const;
const knownWeights = ["normal", "bold"] as const;
const isWeight = (value: unknown): value is FontWeight => value === "normal" || value === "bold";
const boundedString = (value: unknown, max = 512): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max && !/[\x00-\x1f\x7f]/u.test(value);
const validPath = (value: unknown, prefix: "fonts/" | "fonts/licenses/", suffix: ".ttf" | ".txt") =>
  typeof value === "string" && value.startsWith(prefix) && value.endsWith(suffix) &&
  /^[A-Za-z0-9_-]+\.(ttf|txt)$/u.test(value.slice(prefix.length));
const validUrl = (value: unknown): value is string => {
  if (!boundedString(value, 2048)) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !!u.hostname && !u.username && !u.password && !u.hash;
  } catch { return false; }
};
function requireValue(condition: unknown, failure: string): asserts condition {
  if (!condition) throw new Error("Invalid catalog: " + failure);
}
function wordsMatch(query: string, fields: string[]): boolean {
  const terms = canonical(query).split(/\s+/u).filter(Boolean);
  const corpus = fields.map(canonical).join(" ");
  return terms.every(term => corpus.includes(term));
}

/** Validate structure and cross-references without reading arbitrary paths or making network requests. */
export function normalizeCatalog(catalog: Catalog = loadCatalog()): CatalogEntry[] {
  requireValue(catalog && catalog.schema_version === 1, "unsupported schema");
  requireValue(Array.isArray(catalog.fonts) && Array.isArray(catalog.caption_styles) && Array.isArray(catalog.title_styles), "missing collections");
  requireValue(catalog.fonts.length <= 64 && catalog.caption_styles.length <= 128 && catalog.title_styles.length <= 128, "collection too large");
  const families = new Map<string,FontRecord>();
  const entries: CatalogEntry[] = [];
  const assetOwners = new Set<string>();
  for (const f of catalog.fonts) {
    requireValue(f && boundedString(f.family, 128) && f.family === f.family.trim() && !f.family.includes(","), "invalid family");
    const family = canonical(f.family);
    requireValue(!families.has(family), "duplicate family");
    requireValue(boundedString(f.license, 128) && (f.license_options === undefined || boundedString(f.license_options)), "invalid license declaration");
    requireValue(validUrl(f.source) && (f.author_source === undefined || validUrl(f.author_source)), "invalid upstream");
    requireValue(validPath(f.license_file, "fonts/licenses/", ".txt") && typeof f.license_sha256 === "string" && /^[a-f0-9]{64}$/u.test(f.license_sha256), "invalid license asset");
    requireValue(boundedString(f.use) && Array.isArray(f.weights) && f.weights.length > 0 &&
      f.weights.every(isWeight) && new Set(f.weights).size === f.weights.length, "invalid use or weights");
    if(f.axes!==undefined){
      requireValue(Array.isArray(f.axes)&&f.axes.length<=16&&new Set(f.axes.map(a=>a.tag)).size===f.axes.length,"invalid variation axes");
      for(const axis of f.axes)requireValue(axis&&/^[A-Za-z0-9]{4}$/u.test(axis.tag)&&[axis.min,axis.default,axis.max].every(Number.isFinite)&&axis.min<=axis.default&&axis.default<=axis.max,"invalid axis range");
    }
    requireValue(Array.isArray(f.files) && f.files.length > 0 && f.files.length <= 16, "missing font files");
    for (const asset of f.files) {
      requireValue(asset && validPath(asset.path, "fonts/", ".ttf") && typeof asset.sha256 === "string" &&
        /^[a-f0-9]{64}$/u.test(asset.sha256), "invalid font asset or digest");
      requireValue(!assetOwners.has(asset.path.toLowerCase()), "duplicate font asset");
      assetOwners.add(asset.path.toLowerCase());
    }
    families.set(family, f);
    entries.push(toEntry("font", f.family, f, null, null, f.use, null));
  }
  for (const [kind, styles] of [["caption", catalog.caption_styles], ["title", catalog.title_styles]] as const) {
    const ids = new Set<string>();
    for (const style of styles) {
      requireValue(style && boundedString(style.id, 128) && /^[a-z0-9][a-z0-9-]*$/u.test(style.id) && !ids.has(style.id), "invalid or duplicate style id");
      ids.add(style.id);
      requireValue(boundedString(style.font, 128), "invalid style family");
      const f = families.get(canonical(style.font));
      requireValue(f && f.family === style.font && isWeight(style.weight) && f.weights.includes(style.weight), "style references unknown family or unsupported weight");
      requireValue(boundedString(style.command, 1024), "invalid command");
      const genre = "genre" in style ? style.genre : null;
      const description = "effect" in style ? style.effect : style.description;
      requireValue(boundedString(description) && (genre === null || boundedString(genre)), "invalid style metadata");
      const variation=kind==="title"?fixedNativeTitleAxes(style as TitleRecord,f):[];
      entries.push(toEntry(kind, style.id, f, style.weight, genre, description, style.command,variation));
    }
  }
  return entries;
}
function toEntry(kind: CatalogKind, id: string, f: FontRecord, weight: FontWeight | null, genre: string | null,
                 description: string, command: string | null, fixedNativeAxes: FixedNativeAxis[] = []): CatalogEntry {
  return {
    kind, id, family:f.family, weight, weights:weight ? [weight] : [...f.weights],axes:f.axes??[],capabilities:f.capabilities,fixedNativeAxes,arbitraryNativeAxisOverrides:false,
    use:f.use, genre, description, command,
    provenance:{declaredLicense:f.license, declaredLicenseOptions:f.license_options ?? null,
      upstream:f.source,authorUpstream:f.author_source ?? null,licensePath:f.license_file,
      assets:f.files.map(a=>({...a})),declaredLicenseSha256:f.license_sha256??null,licenseSource:f.license_source??null,releaseVersion:f.version??null,status:"catalog-declared"},
    coverage:{status:"unmeasured",scope:"no submitted text checked",priorCorpus:f.coverage??null},
  };
}

/** Explicit AND filters; exact normalized family, license, kind, weight; tokenized use, genre, query.
 * Search deliberately excludes filenames, hashes and executable command strings.
 */
export function queryTypography(filter: CatalogFilter = {}, catalog: Catalog = loadCatalog()): CatalogEntry[] {
  if (!filter || typeof filter !== "object" || Array.isArray(filter)) throw new Error("Invalid catalog filter");
  for (const [key, value] of Object.entries(filter)) {
    if (!["kind","family","license","weight","use","genre","query"].includes(key) ||
        !(key==="query" ? typeof value==="string" && value.length<=200 && !/[\x00-\x1f\x7f]/u.test(value) : boundedString(value, 200))) throw new Error("Invalid catalog filter");
  }
  if (filter.kind !== undefined && !knownKinds.includes(filter.kind)) throw new Error("Invalid catalog kind");
  if (filter.weight !== undefined && !knownWeights.includes(filter.weight)) throw new Error("Invalid catalog weight");
  return normalizeCatalog(catalog).filter(e=>
    (filter.kind === undefined || e.kind === filter.kind) &&
    (filter.family === undefined || canonical(e.family) === canonical(filter.family)) &&
    (filter.license === undefined || canonical(e.provenance.declaredLicense) === canonical(filter.license)) &&
    (filter.weight === undefined || e.weights.includes(filter.weight)) &&
    (filter.use === undefined || wordsMatch(filter.use,[e.use,e.kind])) &&
    (filter.genre === undefined || e.genre !== null && wordsMatch(filter.genre,[e.genre])) &&
    (filter.query === undefined || wordsMatch(filter.query,[e.id,e.family,e.kind,e.use,e.genre ?? "",e.description,e.provenance.declaredLicense]))
  );
}

export interface SpecimenOptions extends Omit<CatalogFilter,"kind"|"genre"> {
  profile?: "720x1280" | "1080x1920";
  fontSizePx?: number;
}
export interface SpecimenEvidence {
  family: string;
  weight: FontWeight;
  assets: ReadonlyArray<{path:string;sha256:string}>;
  licensePath:string;
  licenseSha256:string | null;
  integrity:"verified"|"failed";
  /** Scope is only the exact submitted specimen and selected font/size. */
  status:"measured"|"unavailable";
  coverage:"supported-for-specimen"|"unsupported-for-specimen"|"unmeasured";
  horizontalFit:boolean|null;
  report:ShapeReport|null;
  reason:"measured"|"asset-integrity-failed"|"native-measurement-unavailable"|"bundled-font-unavailable";
}
export interface SpecimenComparison {
  schema_version:1;
  method:"native-pango-horizontal-preflight";
  scope:"submitted specimen only; not font-wide coverage or visual quality certification";
  profile:"720x1280"|"1080x1920";
  fontSizePx:number;
  specimenLines:number;
  results:SpecimenEvidence[];
}

/** Compare submitted plain text at a uniform size/profile. No private text appears in the report.
 * Catalog hash validation is independent of the Pango metrics; unsupported/missing native helpers
 * yield unavailable, not a passing measurement. Does not infer coverage of untested glyphs.
 */
export function compareSpecimen(text:string, options:SpecimenOptions = {}):SpecimenComparison {
  if (typeof text !== "string" || /[\uD800-\uDFFF]/u.test(text) || Buffer.byteLength(text)>8192 || !text.trim() ||
      text.split("\n").length>12 || /[\x00-\x09\x0b-\x1f\x7f\u2028\u2029<>]|&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#[xX][0-9a-fA-F]+);/u.test(text))
    throw new Error("Expected plain specimen text, up to twelve lines and 8 KiB");
  if(!options||typeof options!=="object"||Array.isArray(options)||
     Object.keys(options).some(k=>!["family","license","weight","use","query","profile","fontSizePx"].includes(k)))
    throw new Error("Invalid specimen options");
  const { profile:profileName="720x1280", fontSizePx, ...filter } = options;
  if (profileName!=="720x1280" && profileName!=="1080x1920") throw new Error("Invalid specimen profile");
  const base=profileName==="720x1280"?VERTICAL_720:VERTICAL_1080;
  const size=fontSizePx??base.fontSize;
  if(!Number.isSafeInteger(size)||size<8||size>256) throw new Error("Invalid specimen font size");
  const profile={...base,fontSize:size};
  const docs:SubtitleDocument={format:"srt",cues:[{index:1,startMs:0,endMs:1000,text}]};
  const catalog=loadCatalog();
  const rows=queryTypography({...filter,kind:"font"},catalog);
  if(rows.length>24) throw new Error("Too many candidate fonts; narrow your query");
  const measure=(assets?:VerifiedFontSet)=>rows.map((row):SpecimenEvidence=>{
    const weight=filter.weight??(row.weights.includes("normal")?"normal":row.weights[0]);
    const evidence:SpecimenEvidence={family:row.family,weight,assets:row.provenance.assets,
      licensePath:row.provenance.licensePath,licenseSha256:null,integrity:"failed",status:"unavailable",coverage:"unmeasured",horizontalFit:null,report:null,
      reason:"asset-integrity-failed"};
    if(!assets)return evidence;
    const license=assets.get(evidence.licensePath);
    if(!license||license.sha256!==row.provenance.declaredLicenseSha256)return evidence;
    if(evidence.assets.some(asset=>assets.get(asset.path)?.sha256!==asset.sha256))return evidence;
    evidence.licenseSha256=license.sha256;
    evidence.integrity="verified";
    try {
      const report=checkShapedWidth(docs,profile,row.family,weight);
      if(report.fontSource!=="bundled"){evidence.reason="bundled-font-unavailable";return evidence;}
      evidence.report=report; evidence.reason="measured"; evidence.status="measured";
      evidence.coverage=report.missingGlyphs||report.fallbackLines?"unsupported-for-specimen":"supported-for-specimen";
      evidence.horizontalFit=evidence.coverage==="supported-for-specimen"&&!report.overflow;
    } catch { evidence.reason="native-measurement-unavailable"; }
    return evidence;
  });
  let results:SpecimenEvidence[];
  try{results=withVerifiedFontSet(measure);}catch{results=measure();}
  return {schema_version:1,method:"native-pango-horizontal-preflight",
    scope:"submitted specimen only; not font-wide coverage or visual quality certification",
    profile:profileName,fontSizePx:size,specimenLines:text.split("\n").filter(s=>s.trim()).length,results};
}
