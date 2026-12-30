import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import type {FontWeight} from "./typography.js";
export type CatalogKind="font"|"caption"|"title";
export interface FontRecord {family:string;files:{path:string;sha256:string}[];license:string;license_file:string;source:string;author_source?:string;license_options?:string;weights:FontWeight[];use:string}
export interface CaptionRecord {id:string;font:string;weight:FontWeight;description:string;command:string}
export interface TitleRecord {id:string;font:string;weight:FontWeight;genre:string;effect:string;command:string}
export interface Catalog {schema_version:number;product:string;encoding:string;offline:boolean;profiles:string[];fonts:FontRecord[];caption_styles:CaptionRecord[];title_styles:TitleRecord[];workflow:Record<string,string>}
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
