import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadCatalog, searchCatalog, frameProfile, parseSubtitles, checkDocument, REEL_PROFILE,
  checkShapedWidth, renderTitle, recommendTypography, fitCaption, productionPack, BUNDLED_FONTS,
  typographyNames, TITLE_STYLES } from "../dist/index.js";
const catalog=loadCatalog();
const annotations={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
const profile=z.enum(["720x1280","1080x1920"]).default("720x1280");
const kind=z.enum(["font","caption","title"]);
const type=z.enum(["title","caption"]);
const format=z.enum(["srt","vtt"]).default("srt");
const input=z.string().min(1).max(16000).refine(s=>Buffer.byteLength(s)<=48000,"Maximum 48 KiB input");
const title=z.string().min(1).max(300).refine(s=>Buffer.byteLength(s)<=2048,"Maximum 2048 bytes");
const mood=z.string().max(100).default("");
const titleStyle=z.enum(Object.keys(TITLE_STYLES));
const captionStyle=z.enum(typographyNames());
const weight=z.enum(["normal","bold"]).default("normal");
const pngLimit=4*1024*1024,zipLimit=7*1024*1024;
const version="0.1.0";
function sha(bytes){return createHash("sha256").update(bytes).digest("hex");}
function output(data){
  const text=JSON.stringify(data);
  if(text.length>100000)throw Error("Result exceeds the text output limit. Narrow the input or page the search.");
  return {content:[{type:"text",text}],structuredContent:data};
}
function plainDoc(text,fmt){
  const doc=parseSubtitles(text,"source."+fmt);
  if(doc.cues.length>100)throw Error("Up to 100 cues per MCP request; split longer documents into sections or use CLI.");
  return doc;
}
function previewReport(report){
  return {...report,lines:report.lines.slice(0,200),lineCount:report.lines.length,linesTruncated:report.lines.length>200};
}
function fontDetails(family){
  const f=catalog.fonts.find(x=>x.family===family);
  if(!f||!BUNDLED_FONTS.includes(family))throw Error("Use an exact bundled font family from mck_search_catalog.");
  return f;
}
function register(server,name,title,description,inputSchema,fn){
  server.registerTool(name,{title,description,inputSchema,annotations},async (args)=>{
    try{return fn(args);}
    catch(error){return {isError:true,content:[{type:"text",text:error instanceof Error?error.message:"Operation failed"}]};}
  });
}
export function createServer(){
  const server=new McpServer({name:"malayalam-caption-kit-mcp",version});
  register(server,"mck_capabilities","Available local capabilities",
    "Check the catalog version, supported frame sizes, and whether optional native helpers are present. Presence is not a render test.",
    z.strictObject({}),()=>output({adapterVersion:version,catalogVersion:catalog.schema_version,transport:"stdio",network:false,
      profiles:catalog.profiles,fonts:catalog.fonts.length,titleStyles:catalog.title_styles.length,captionStyles:catalog.caption_styles.length,
      nativeHelpersPresent:{measure:existsSync(fileURLToPath(new URL("../native/bin/mck-pango-measure",import.meta.url))),title:existsSync(fileURLToPath(new URL("../native/bin/mck-pango-title",import.meta.url)))},
      limitations:"No arbitrary file input/output, no network, no publishing. Native checks require the local build."}));
  register(server,"mck_search_catalog","Search licensed fonts and styles",
    "Search the canonical catalog by genre, font family, effect or use. Result includes exact font provenance or style commands. Page with offset and limit.",
    z.strictObject({query:z.string().max(200).default(""),kind:kind.optional(),limit:z.number().int().min(1).max(25).default(12),offset:z.number().int().min(0).max(10000).default(0)}),
    ({query,kind,limit,offset})=>{const all=searchCatalog(query,kind,catalog),matches=all.slice(offset,offset+limit);return output({catalogVersion:catalog.schema_version,total:all.length,offset,matches,nextOffset:offset+matches.length<all.length?offset+matches.length:null});});
  register(server,"mck_font_details","Font source and license",
    "Look up one bundled Unicode Malayalam family (exact family from catalog); returns original asset SHA-256, source, license file, available weights, and any measured coverage in the catalog.",
    z.strictObject({family:z.string().min(1).max(128)}),({family})=>output(fontDetails(family)));
  register(server,"mck_compare_fonts","Measure Malayalam text across fonts",
    "Compare actual Pango-shaped widths, available width, missing glyphs and substitution for 1–6 bundled families. A passing horizontal check does not certify final video readability.",
    z.strictObject({text:title,families:z.array(z.string().min(1).max(128)).min(1).max(6),weight,profile}),
    ({text,families,weight,profile})=>{if(text.split("\n").length>3)throw Error("Compare up to three lines");const results=[];for(const family of [...new Set(families)]){const f=fontDetails(family);if(!f.weights.includes(weight)){results.push({family,weight,verified:false,reason:"Requested weight is not shipped"});continue;}try{const result=checkShapedWidth({format:"srt",cues:[{index:1,startMs:0,endMs:3000,text}]},frameProfile(profile),family,weight);results.push({family,weight,verified:true,report:previewReport(result)});}catch(error){results.push({family,weight,verified:false,reason:error instanceof Error?error.message:"Measurement failed"});}}return output({profile,engine:"Pango native",results});});
  register(server,"mck_check_captions","Check subtitle timing and text",
    "Check plain SRT or WebVTT for cue timing, overlap, grapheme reading rate, line length and QC problems. This is text QC, not shaped width or video review.",
    z.strictObject({subtitles:input,format}),
    ({subtitles,format})=>{const qc=checkDocument(plainDoc(subtitles,format),REEL_PROFILE);return output({...qc,issueCount:qc.issues.length,issues:qc.issues.slice(0,100),issuesTruncated:qc.issues.length>100});});
  register(server,"mck_recommend_typography","Recommend a measured typography treatment",
    "Recommend title/caption styles using actual native render or measured fit followed by mood keyword matching, not a creative quality score. For captions, supply plain subtitle content and format.",
    z.strictObject({text:input,kind:type,mood,profile,format}),
    ({text,kind,mood,profile,format})=>{if(kind==="caption")plainDoc(text,format);return output(recommendTypography(text,kind,mood,frameProfile(profile),format));});
  register(server,"mck_render_title","Render a genuine transparent title PNG",
    "Render one to three short Unicode Malayalam lines in a native Pango/Cairo cinematic title style. Returns actual PNG image content, SHA-256 and frame dimensions. It does not write files to user paths.",
    z.strictObject({text:title,style:titleStyle,profile}),
    ({text,style,profile})=>{const p=frameProfile(profile),r=renderTitle(text,style,p.playResX,p.playResY);if(r.png.length>pngLimit)throw Error("PNG exceeds MCP image size limit; use local CLI export.");const receipt={style:r.style,fontSize:r.fontSize,width:p.playResX,height:p.playResY,mimeType:"image/png",sha256:sha(r.png),bytes:r.png.length,filename:"title.png"};return {structuredContent:receipt,content:[{type:"text",text:JSON.stringify(receipt)},{type:"image",mimeType:"image/png",data:r.png.toString("base64")}]};});
  register(server,"mck_export_captions","Generate measured ASS captions",
    "Run text QC and actual native horizontal fit; conservatively reduce size only when necessary, reject missing/substituted glyphs. Return complete ASS text and a checksum, not an aesthetic or final render approval.",
    z.strictObject({subtitles:input,format,style:captionStyle,profile}),
    ({subtitles,format,style,profile})=>{plainDoc(subtitles,format);const r=fitCaption(subtitles,format,style,frameProfile(profile));const ass=Buffer.from(r.ass);return output({filename:"captions.ass",mimeType:"text/plain",profile,style,fontSize:r.fontSize,requestedSize:r.requestedSize,sha256:sha(ass),bytes:ass.length,report:previewReport(r.report),ass:r.ass});});
  register(server,"mck_build_production_pack","Build a verified editor asset pack",
    "Generate a real title PNG and measured ASS in one ZIP including exact font binaries, licenses and manifest. Default returns receipt only; set includeArchive=true for an embedded binary ZIP resource if the MCP client supports it. No arbitrary destination path.",
    z.strictObject({titleText:title,subtitles:input,format,titleStyle,captionStyle,profile,includeArchive:z.boolean().default(false)}),
    (args)=>{plainDoc(args.subtitles,args.format);const r=productionPack(args.titleText,args.subtitles,args.format,args.titleStyle,args.captionStyle,frameProfile(args.profile));if(r.zip.length>zipLimit)throw Error("Pack exceeds MCP archive size limit.");const receipt={filename:"typography-pack.zip",mimeType:"application/zip",bytes:r.zip.length,sha256:sha(r.zip),manifest:r.manifest,archiveIncluded:args.includeArchive};if(!args.includeArchive)return output(receipt);return {structuredContent:receipt,content:[{type:"text",text:JSON.stringify(receipt)},{type:"resource",resource:{uri:"mck://production/"+receipt.sha256+".zip",mimeType:"application/zip",blob:r.zip.toString("base64")}}]};});
  return server;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])void serveStdio(createServer);
