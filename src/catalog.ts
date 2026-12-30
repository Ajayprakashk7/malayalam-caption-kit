import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import type {FontWeight} from "./typography.js";
export type CatalogKind="font"|"caption"|"title";
export interface VariationAxis {tag:string;min:number;default:number;max:number}
export interface FontRecord {coverage_class?:"display-only-partial"|"bounded-corpus-qualified";designer?:string;upstream_release_tag?:string;related_family?:string;release_status?:string;axes?:VariationAxis[];capabilities?:{browser_font_load?:string;browser_variable_preview?:string;native_variable_axes?:boolean;native_weight_selection?:FontWeight[];native_color_preservation?:boolean};upstream_archive_sha256?:string;family:string;files:{path:string;sha256:string;upstream_url?:string}[];license:string;license_file:string;source:string;author_source?:string;license_options?:string;license_sha256?:string;license_source?:string;license_archive_entry?:string;version?:string;coverage?:{engine:string;corpus_cases:number;corpus_sha256:string;unknown_glyphs:number;fallback_runs:number;measurements:{weight:FontWeight;max_width_px_at_32:number;max_width_px_at_48:number}[];scope:string};weights:FontWeight[];use:string}
export interface CaptionRecord {id:string;font:string;weight:FontWeight;description:string;command:string}
export interface TitleRecord {background_guidance?:string;art_revision?:string;native_variation?:string;motion_note?:string;id:string;font:string;weight:FontWeight;genre:string;effect:string;command:string}
export interface BrowserOnlyFontRecord {family:string;files:{path:string;sha256:string;upstream_url:string;archive_entry:string}[];source:string;version:string;license:string;license_file:string;license_sha256:string;license_source:string;license_archive_entry:string;axes:VariationAxis[];upstream_archive_sha256:string;use:string;capabilities:{browser_color_preview:string;native_color_preservation:false;native_title_supported:false;native_variable_axes:false};scope:string}
export interface Catalog {browser_only_fonts?:BrowserOnlyFontRecord[];schema_version:number;product:string;encoding:string;offline:boolean;profiles:string[];fonts:FontRecord[];caption_styles:CaptionRecord[];title_styles:TitleRecord[];workflow:Record<string,string>}
export type CatalogMatch={kind:"font";record:FontRecord}|{kind:"caption";record:CaptionRecord}|{kind:"title";record:TitleRecord};
export function loadCatalog():Catalog {
  const d=JSON.parse(readFileSync(fileURLToPath(new URL("../catalog.json",import.meta.url)),"utf8")) as Catalog;
  if(d.schema_version!==1||!Array.isArray(d.fonts)||!Array.isArray(d.caption_styles)||!Array.isArray(d.title_styles))
    throw new Error("Unsupported typography catalog");
  return d;
}
export function searchCatalog(query="",kind?:CatalogKind,catalog=loadCatalog()):CatalogMatch[]{
  if(query.length>200||kind!==undefined&&!["font","caption","title"].includes(kind))throw new Error("Invalid catalog query");
  const words=query.normalize("NFC").toLocaleLowerCase().trim().split(/\s+/u).filter(Boolean);
  const all:CatalogMatch[]=[...catalog.fonts.map(record=>({kind:"font" as const,record})),
    ...catalog.caption_styles.map(record=>({kind:"caption" as const,record})),
    ...catalog.title_styles.map(record=>({kind:"title" as const,record}))];
  return all.filter(item=>(!kind||item.kind===kind)&&words.every(word=>JSON.stringify(item.record).normalize("NFC").toLocaleLowerCase().includes(word)));
}
