import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio, StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadCatalog, searchCatalog, frameProfile, parseSubtitles, checkDocument, REEL_PROFILE,
  checkShapedWidth, inspectGlyphs, renderTitle, recommendTypography, fitCaption, productionPack, BUNDLED_FONTS,
  typographyNames, TITLE_STYLES, graphemeCount, queryTypography, compareSpecimen, renderTitleLockup, LOCKUP_THEMES, editorPack, cueOverlayPack, OVERLAY_RATES, planTypographyRecipe, fixedNativeTitleAxes } from "../dist/index.js";
import {CaptionFitError} from "../dist/fit-error.js";
import {TitleFitError} from "../dist/title.js";
const catalog=loadCatalog();
const annotations={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
const profile=z.enum(["720x1280","1080x1920"]).default("720x1280");
const kind=z.enum(["font","caption","title"]);
const type=z.enum(["title","caption"]);
const format=z.enum(["srt","vtt"]).default("srt");
const input=z.string().min(1).max(16000).refine(s=>Buffer.byteLength(s)<=48000,"Maximum 48 KiB input");
const title=z.string().min(1).max(300).refine(s=>Buffer.byteLength(s)<=2048&&graphemeCount(s)<=80&&s.trim().split("\n").length<=3,"Maximum 80 graphemes and three lines");
const mood=z.string().max(100).default("");
const titleStyle=z.enum(Object.keys(TITLE_STYLES));
const captionStyle=z.enum(typographyNames());
const weight=z.enum(["normal","bold"]).default("normal");
const pngLimit=4*1024*1024,zipLimit=7*1024*1024;
const version="0.3.0";
function sha(bytes){return createHash("sha256").update(bytes).digest("hex");}
function output(data){
  const text=JSON.stringify(data);
  if(text.length>100000)throw Error("Result exceeds the text output limit. Narrow the input or page the search.");
  return {content:[{type:"text",text}],structuredContent:data};
}
function plainDoc(text,fmt){
  let doc;try{doc=parseSubtitles(text,"source."+fmt);}catch{throw Error("Invalid plain subtitle format or timing. Check SRT/WebVTT syntax; no raw input echoed.");}
  if(doc.vttBlocks?.length||doc.cues.some(c=>c.style||c.settings||c.ass?.rawText||/[<>]|&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#[xX][0-9a-fA-F]+);|[\x00-\x09\x0b-\x1f\x7f\u2028\u2029]|\\[Nnh]/u.test(c.text)))throw Error("MCP accepts only plain subtitle text, without markup, entities, timed-cue styling or literal ASS escape sequences.");
  if(doc.cues.length>100)throw Error("Up to 100 cues per MCP request; split longer documents into sections or use CLI.");
  return doc;
}
function previewReport(report){
  return {...report,lines:report.lines.slice(0,200),lineCount:report.lines.length,linesTruncated:report.lines.length>200};
}
function fixedStyleInfo(style){
  const title=catalog.title_styles.find(s=>s.id===style);
  const font=catalog.fonts.find(f=>f.family===title?.font);
  if(!title||!font)throw Error("Catalog title preset unavailable");
  const axes=fixedNativeTitleAxes(title,font);
  return {style:title.id,family:title.font,axes};
}
function fixedStyleList(family){
  return catalog.title_styles.filter(s=>!family||s.font===family).map(s=>fixedStyleInfo(s.id)).filter(s=>s.axes.length);
}
function fontDetails(family){
  const f=catalog.fonts.find(x=>x.family===family);
  if(!f||!BUNDLED_FONTS.includes(family))throw Error("Use an exact bundled font family from mck_search_catalog.");
  return {...f,arbitraryNativeAxisOverrides:false,nativeFixedTitleStyles:fixedStyleList(family)};
}
const handlers=new Map();
const heavy=new Set(["mck_inspect_glyphs","mck_compare_fonts","mck_recommend_typography","mck_render_title","mck_render_title_lockup","mck_export_captions","mck_build_production_pack","mck_build_editor_pack","mck_build_cue_overlay_pack"]);
let active=false;
let activeOperation=null;
const failure=text=>({isError:true,content:[{type:"text",text}]});
function run(fn,args){try{return fn(args);}catch(error){if(error instanceof CaptionFitError||error instanceof TitleFitError)return {...failure(error.message),structuredContent:{fitFailure:error.details}};return failure(error instanceof Error?error.message:"Operation failed");}}
async function bounded(name,args,signal){
  if(active)return failure("One native operation is already running. Retry after it completes.");
  if(signal?.aborted)return failure("Request cancelled.");
  active=true;
  const grouped=process.platform!=="win32";
  let directory;
  try{
    directory=mkdtempSync(join(tmpdir(),"mck-operation-"));
    return await new Promise(resolve=>{
      const child=spawn(process.execPath,[fileURLToPath(new URL("./worker.mjs",import.meta.url))],{
        stdio:["pipe","pipe","pipe"],detached:grouped,windowsHide:true,
        env:{...process.env,TMPDIR:directory,TMP:directory,TEMP:directory}
      });
      const chunks=[];let bytes=0,reason="",settled=false;
      const kill=message=>{
        if(!reason)reason=message;
        if(child.pid){try{if(grouped)process.kill(-child.pid,"SIGKILL");else child.kill("SIGKILL");}catch{/* Child may already be closed. */}}
      };
      // Keep ownership in the parent. A killed worker cannot run the native
      // renderer's finally, so its entire private temp root is cleaned here.
      activeOperation={kill,cleanup:()=>rmSync(directory,{recursive:true,force:true})};
      const abort=()=>kill("Request cancelled.");
      const timer=setTimeout(()=>kill("Native operation exceeded 25 seconds. Narrow the input or use the local CLI."),25000);
      const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener("abort",abort);resolve(value);};
      signal?.addEventListener("abort",abort,{once:true});
      if(signal?.aborted)abort();
      child.stdout.on("data",chunk=>{
        bytes+=chunk.length;if(bytes>9_750_000){kill("MCP output exceeds response limit. Use local CLI export.");return;}
        if(!reason)chunks.push(chunk);
      });
      child.stderr.resume();
      child.stdin.on("error",()=>{});
      child.on("error",()=>{reason||="Native worker failed to start.";});
      child.on("close",code=>{
        if(reason)return finish(failure(reason));
        if(code!==0)return finish(failure("Native worker exited before completing."));
        try{finish(JSON.parse(Buffer.concat(chunks).toString("utf8")));}catch{finish(failure("Invalid native worker output."));}
      });
      child.stdin.end(JSON.stringify({name,args}));
    });
  }catch{return failure("Native worker could not start.");}
  finally{
    let cleaned=true;
    try{if(directory)rmSync(directory,{recursive:true,force:true});}
    catch{cleaned=false;}
    activeOperation=null;active=false;
    if(!cleaned)return failure("Native temporary output cleanup failed. Inspect the local temporary directory before retrying.");
  }
}
function register(server,name,title,description,inputSchema,fn){
  handlers.set(name,{inputSchema,fn});
  server.registerTool(name,{title,description,inputSchema,annotations},async (args,ctx)=>{
    if(heavy.has(name))return bounded(name,args,ctx?.mcpReq?.signal);
    return run(fn,args);
  });
}
export function executeToolDirect(name,args){
  if(!handlers.size)createServer();
  const handler=handlers.get(name);if(!handler)return failure("Unknown tool");
  const parsed=handler.inputSchema.safeParse(args);if(!parsed.success)return failure("Invalid tool arguments.");
  return run(handler.fn,parsed.data);
}
export function createServer(){
  const server=new McpServer({name:"malayalam-caption-kit-mcp",version});
  register(server,"mck_capabilities","Available local capabilities",
    "Check the catalog version, supported frame sizes, and whether optional native helpers are present. Presence is not a render test.",
    z.strictObject({}),()=>output({adapterVersion:version,catalogVersion:catalog.schema_version,transport:"stdio",network:false,
      profiles:catalog.profiles,fonts:catalog.fonts.length,browserOnlyFonts:catalog.browser_only_fonts?.length??0,titleStyles:catalog.title_styles.length,captionStyles:catalog.caption_styles.length,
      nativeCustomization:{namedWeights:["normal","bold"],arbitraryAxisOverrides:false,fixedTitleStyles:fixedStyleList(),scope:"Fixed axes are built into named title presets; no arbitrary native axes or new render evidence from capability listing."},
      nativeHelpersPresent:{measure:existsSync(fileURLToPath(new URL("../native/bin/mck-pango-measure",import.meta.url))),title:existsSync(fileURLToPath(new URL("../native/bin/mck-pango-title",import.meta.url))),lockup:existsSync(fileURLToPath(new URL("../native/bin/mck-pango-title-lockup",import.meta.url))),cueOverlay:existsSync(fileURLToPath(new URL("../native/bin/mck-pango-cue-overlay",import.meta.url)))},
      glyphClinic:{nativeHelperPresent:existsSync(fileURLToPath(new URL("../native/bin/mck-pango-measure",import.meta.url))),sourceOffsets:"parsed-line-utf8",textDisclosedByDefault:false,maxCues:100,maxMeasuredLines:256,maxUniqueUtf8Bytes:16384,maxOccurrenceUtf8Bytes:65536,maxIssueOccurrences:4096,maxReportJsonCharacters:100000,scope:"Actual Pango clusters, family substitution and whole-input horizontal fit alternatives; no source rewrite or final video certification."},
      cueOverlay:{frameRates:OVERLAY_RATES,durationMsMax:600000,cuesMax:100,uniqueArtworkMax:24,archiveBytesMax:zipLimit,scope:"Native PNG cue assets and exact editable source; manual destination placement only."},
      limitations:"No arbitrary file input/output, no network, no publishing. Native checks require the local build."}));
  register(server,"mck_search_catalog","Search licensed fonts and styles",
    "Search the canonical catalog by genre, font family, effect or use. Result includes exact font provenance or style commands. Page with offset and limit.",
    z.strictObject({query:z.string().max(200).default(""),kind:kind.optional(),limit:z.number().int().min(1).max(25).default(12),offset:z.number().int().min(0).max(10000).default(0)}),
    ({query,kind,limit,offset})=>{const all=searchCatalog(query,kind,catalog),matches=all.slice(offset,offset+limit);return output({catalogVersion:catalog.schema_version,total:all.length,offset,matches,nextOffset:offset+matches.length<all.length?offset+matches.length:null});});
  register(server,"mck_query_database","Query normalized typography database",
    "Apply structured AND filters by exact family, declared license, weight, intended use, genre and free text. Each row includes provenance and bounded prior-corpus evidence; prior evidence is not a measurement of new text.",
    z.strictObject({kind:kind.optional(),family:z.string().min(1).max(128).optional(),license:z.string().min(1).max(128).optional(),weight:z.enum(["normal","bold"]).optional(),use:z.string().min(1).max(128).optional(),genre:z.string().min(1).max(128).optional(),query:z.string().max(200).default(""),limit:z.number().int().min(1).max(25).default(12),offset:z.number().int().min(0).max(10000).default(0)}),
    ({limit,offset,...filter})=>{const rows=queryTypography(filter,catalog),matches=rows.slice(offset,offset+limit);return output({catalogVersion:catalog.schema_version,total:rows.length,offset,matches,nextOffset:offset+matches.length<rows.length?offset+matches.length:null});});
  register(server,"mck_browser_fonts","Browser-only color font catalog",
    "Discover separately licensed browser-only color fonts, exact WOFF2 assets, supported variable axes and source/rights. They are intentionally not supported by native PNG title path rendering; use browser preview lab. This is metadata, not a native render claim.",
    z.strictObject({query:z.string().max(128).default("")}),({query})=>output({catalogVersion:catalog.schema_version,scope:"Browser-only, not native title rendering",fonts:(catalog.browser_only_fonts??[]).filter(f=>f.family.toLocaleLowerCase().includes(query.toLocaleLowerCase())||f.use.toLocaleLowerCase().includes(query.toLocaleLowerCase()))}));
  register(server,"mck_font_details","Font source and license",
    "Look up one bundled Unicode Malayalam family (exact family from catalog); returns original asset SHA-256, source, license file, available weights, and any measured coverage in the catalog.",
    z.strictObject({family:z.string().min(1).max(128)}),({family})=>output(fontDetails(family)));
  register(server,"mck_plan_typography","Plan a stateless typography recipe",
    "Choose exact native role/style (including fixed title presets) or font for named-weight measurement, or a browser-preview family with declared axis values. Arbitrary native overrides are refused. Outputs versioned recipe and digests, never a new render/fit claim.",
    z.strictObject({target:z.enum(["native","browser-preview"]),role:type,family:z.string().min(1).max(128).optional(),style:z.string().min(1).max(64).optional(),weight:z.enum(["normal","bold"]).optional(),profile,axes:z.array(z.strictObject({tag:z.string().regex(/^[A-Za-z0-9]{4}$/),value:z.number().finite()})).max(16).default([])}),
    args=>output(planTypographyRecipe(args,catalog)));
  register(server,"mck_compare_fonts","Measure Malayalam text across fonts",
    "Compare actual Pango-shaped widths, available width, missing glyphs and substitution for 1–6 bundled families. A passing horizontal check does not certify final video readability.",
    z.strictObject({text:title,families:z.array(z.string().min(1).max(128)).min(1).max(6),weight,profile,fontSizePx:z.number().int().min(8).max(256).optional()}),
    ({text,families,weight,profile,fontSizePx})=>{if(text.split("\n").length>3)throw Error("Compare up to three lines");const results=[];for(const family of [...new Set(families)]){const f=fontDetails(family);if(!f.weights.includes(weight)){results.push({family,weight,measured:false,coveragePass:null,fits:null,reason:"Requested weight is not shipped"});continue;}
      const e=compareSpecimen(text,{family,weight,profile,...(fontSizePx?{fontSizePx}:{})}).results[0];
      if(!e||e.status!=="measured"||!e.report){results.push({family,weight,measured:false,coveragePass:null,fits:null,integrity:e?.integrity??"failed",reason:e?.reason??"Measurement unavailable"});continue;}
      results.push({family,weight,measured:true,integrity:e.integrity,licenseSha256:e.licenseSha256,coveragePass:e.coverage==="supported-for-specimen",fits:e.horizontalFit,report:previewReport(e.report)});}
      return output({profile,engine:"Pango native",scope:"Submitted specimen only; no visual quality certification.",results});});
  register(server,"mck_inspect_glyphs","Inspect actual native glyph cluster fallback",
    "Diagnose unknown or substituted Pango shaping clusters in supplied plain SRT/WebVTT. Returns parsed-line UTF-8 byte/grapheme ranges, actual family, original fit and measured full-input alternatives with zero missing/fallback/overflow counts, line totals, same-size/frame metrics and verified local font/license hashes plus declared source/rights. These receipts already establish horizontal coverage for this exact submitted input; no repeated font details or glyph measurement is needed unless the input, size, profile, weight or font changes. No text or codepoints by default; includeText=true reveals affected source spans. No user filesystem inputs, source rewriting or final-render approval.",
    z.strictObject({subtitles:input,format,family:z.enum(BUNDLED_FONTS),weight,profile,fontSizePx:z.number().int().min(8).max(256).optional(),includeText:z.boolean().default(false)},{error:"Invalid Glyph Clinic arguments."}),
    ({subtitles,format,family,weight,profile,fontSizePx,includeText})=>{
      const f=fontDetails(family);
      if(!f.weights.includes(weight))throw Error("Requested nominal weight is not declared for this bundled family. Choose a supported weight.");
      const doc=plainDoc(subtitles,format);
      const p=frameProfile(profile);
      const report=inspectGlyphs(doc,{...p,...(fontSizePx?{fontSize:fontSizePx}:{})},family,weight,{includeText});
      return output({...report,profile,textIncluded:includeText,sourceChanged:false,artifactCreated:false,scope:"Actual local native diagnostic, parsed-line UTF-8; source preserved. Alternatives cover full input horizontally only."});
    });
  register(server,"mck_check_captions","Check subtitle timing and text",
    "Check plain SRT or WebVTT for cue timing, overlap, grapheme reading rate, line length and QC problems. This is text QC, not shaped width or video review.",
    z.strictObject({subtitles:input,format}),
    ({subtitles,format})=>{const qc=checkDocument(plainDoc(subtitles,format),REEL_PROFILE);const issues=qc.issues.slice(0,100).map(i=>({...i,message:i.rule==="orphaned-sign"?"Line starts with an orphaned Malayalam sign; a grapheme was split.":i.rule==="line-too-long"?"Line exceeds the maximum grapheme count; review its length.":i.message}));return output({...qc,issueCount:qc.issues.length,issues,issuesTruncated:qc.issues.length>100});});
  register(server,"mck_recommend_typography","Recommend a measured typography treatment",
    "Recommend title/caption styles using actual native render or measured fit followed by mood keyword matching, not a creative quality score. For captions, supply plain subtitle content and format.",
    z.strictObject({text:input,kind:type,mood,profile,format}).refine(v=>v.kind!=="title"||title.safeParse(v.text).success,"Title must be at most 80 graphemes and three lines"),
    ({text,kind,mood,profile,format})=>{if(kind==="caption")plainDoc(text,format);return output(recommendTypography(text,kind,mood,frameProfile(profile),format));});
  register(server,"mck_render_title","Render a genuine transparent title PNG",
    "Render one to three short Unicode Malayalam lines in a native Pango/Cairo cinematic title style. Returns actual PNG image content, SHA-256 and frame dimensions. It does not write files to user paths.",
    z.strictObject({text:title,style:titleStyle,profile}),
    ({text,style,profile})=>{const fixed=fixedStyleInfo(style),p=frameProfile(profile),r=renderTitle(text,style,p.playResX,p.playResY);if(r.png.length>pngLimit)throw Error("PNG exceeds MCP image size limit; use local CLI export.");const receipt={style:r.style,fontSize:r.fontSize,nativeVariation:{mode:fixed.axes.length?"fixed-title-preset":"named-weight-only",appliedPresetAxes:fixed.axes,scope:"Preset-declared axes; no independent runtime axis measurement."},width:p.playResX,height:p.playResY,mimeType:"image/png",sha256:sha(r.png),bytes:r.png.length,filename:"title.png"};return {structuredContent:receipt,content:[{type:"text",text:JSON.stringify(receipt)},{type:"image",mimeType:"image/png",data:r.png.toString("base64")}]};});
  register(server,"mck_render_title_lockup","Render bilingual title with measured hierarchy",
    "Create a transparent native Malayalam title, Latin-script translation and optional episode label, with distinct role sizes, center or lower-left composition, and measured alpha bounds. No footage overlay or final contrast guarantee.",
    z.strictObject({title:z.string().min(1).max(240),translation:z.string().min(1).max(240),metadata:z.string().max(120).optional(),theme:z.enum(Object.keys(LOCKUP_THEMES)).default("monsoon"),layout:z.enum(["center","lower-left"]).default("center"),profile}),
    ({profile,...args})=>{const p=frameProfile(profile),r=renderTitleLockup(args,p.playResX,p.playResY);if(r.png.length>pngLimit)throw Error("PNG exceeds MCP image size limit; use local CLI export.");const receipt={theme:r.theme,layout:r.layout,...r.receipt,mimeType:"image/png",sha256:sha(r.png),bytes:r.png.length,filename:"title-lockup.png",scope:"Measured transparent asset only; check contrast on actual footage."};return {structuredContent:receipt,content:[{type:"text",text:JSON.stringify(receipt)},{type:"image",mimeType:"image/png",data:r.png.toString("base64")}]};});
  register(server,"mck_export_captions","Generate measured ASS captions",
    "Run text QC and actual native horizontal fit; conservatively reduce size only when necessary, reject missing/substituted glyphs. Return complete ASS text and a checksum, not an aesthetic or final render approval.",
    z.strictObject({subtitles:input,format,style:captionStyle,profile}),
    ({subtitles,format,style,profile})=>{plainDoc(subtitles,format);const r=fitCaption(subtitles,format,style,frameProfile(profile));const ass=Buffer.from(r.ass);return output({filename:"captions.ass",mimeType:"text/plain",profile,style,fontSize:r.fontSize,requestedSize:r.requestedSize,sha256:sha(ass),bytes:ass.length,report:previewReport(r.report),ass:r.ass});});
  register(server,"mck_build_production_pack","Build a verified editor asset pack",
    "Generate a real title PNG and measured ASS in one ZIP including exact font binaries, licenses and manifest. Default returns receipt only; set includeArchive=true for an embedded binary ZIP resource if the MCP client supports it. No arbitrary destination path.",
    z.strictObject({titleText:title,subtitles:input,format,titleStyle,captionStyle,profile,includeArchive:z.boolean().default(false)}),
    (args)=>{plainDoc(args.subtitles,args.format);const r=productionPack(args.titleText,args.subtitles,args.format,args.titleStyle,args.captionStyle,frameProfile(args.profile));if(r.zip.length>zipLimit)throw Error("Pack exceeds MCP archive size limit.");const receipt={filename:"typography-pack.zip",mimeType:"application/zip",bytes:r.zip.length,sha256:sha(r.zip),manifest:r.manifest,archiveIncluded:args.includeArchive};if(!args.includeArchive)return output(receipt);return {structuredContent:receipt,content:[{type:"text",text:JSON.stringify(receipt)},{type:"resource",resource:{uri:"mck://production/"+receipt.sha256+".zip",mimeType:"application/zip",blob:r.zip.toString("base64")}}]};});
  register(server,"mck_build_editor_pack","Build portable video editor handoff",
    "Generate editable UTF-8 SRT preserving exact millisecond cues, transparent native title PNG, verified original font files and licenses, placement and style recipes, and checksummed ZIP. Suitable for documented manual CapCut SRT/PNG imports where available, not a native CapCut project or certified editor rendering. Optional archive resource may contain submitted source text.",
    z.strictObject({title:z.discriminatedUnion("kind",[z.strictObject({kind:z.literal("legacy"),text:title,style:titleStyle}),z.strictObject({kind:z.literal("lockup"),lockup:z.strictObject({title:z.string().min(1).max(240),translation:z.string().min(1).max(240),metadata:z.string().max(120).optional(),theme:z.enum(Object.keys(LOCKUP_THEMES)).optional(),layout:z.enum(["center","lower-left"]).optional()})})]),captions:input,format,captionStyle,profile,titleStartMs:z.number().int().min(0).max(86400000).optional(),titleEndMs:z.number().int().min(1).max(86400000).optional(),includeAss:z.boolean().default(false),includeArchive:z.boolean().default(false)}),
    ({includeArchive,...args})=>{const r=editorPack(args);if(r.zip.length>zipLimit)throw Error("Editor pack exceeds MCP archive size limit; use local CLI.");const receipt={filename:"editor-handoff.zip",mimeType:"application/zip",bytes:r.zip.length,sha256:sha(r.zip),manifest:r.manifest,archiveIncluded:includeArchive};if(!includeArchive)return output(receipt);return {structuredContent:receipt,content:[{type:"text",text:JSON.stringify(receipt)},{type:"resource",resource:{uri:"mck://editor/"+receipt.sha256+".zip",mimeType:"application/zip",blob:r.zip.toString("base64")}}]};});
  register(server,"mck_build_cue_overlay_pack","Build native timed caption overlay handoff",
    "Generate real transparent full-frame PNGs per unique source cue, exact editable SRT and original UTF-8 input, licensed fonts and frame-start placement ledger. Explicit profile, frame rate and footage duration required. Default is receipt only; opt in to the binary ZIP (contains submitted text). Manual editor handoff, not a native editor project or certified destination import.",
    z.strictObject({captions:input,format,captionStyle,profile:z.enum(["720x1280","1080x1920"]),fps:z.enum(OVERLAY_RATES),durationMs:z.number().int().min(1).max(600000),includeArchive:z.boolean().default(false)}),
    ({includeArchive,...args})=>{const r=cueOverlayPack(args);if(r.zip.length>zipLimit)throw Error("Cue overlay pack exceeds MCP archive size limit; use local CLI.");const receipt={filename:"cue-overlays.zip",mimeType:"application/zip",bytes:r.zip.length,sha256:sha(r.zip),manifest:r.manifest,archiveIncluded:includeArchive};if(!includeArchive)return output(receipt);return {structuredContent:receipt,content:[{type:"text",text:JSON.stringify(receipt)},{type:"resource",resource:{uri:"mck://cue-overlays/"+receipt.sha256+".zip",mimeType:"application/zip",blob:r.zip.toString("base64")}}]};});
  return server;
}
function isDirectEntry(){
  // Node resolves the ESM import URL through symlinks, while argv keeps the
  // caller's path. Compare both canonical paths without starting on import.
  try{return Boolean(process.argv[1])&&realpathSync(fileURLToPath(import.meta.url))===realpathSync(process.argv[1]);}
  catch{return false;}
}
if(isDirectEntry()){
  const handle=serveStdio(createServer,{transport:new StdioServerTransport(process.stdin,process.stdout,{maxBufferSize:256*1024})});
  // EOF or a normal termination of the local server must not orphan a detached
  // renderer. The regular close callback cleans after the child exits; exit is
  // a synchronous best-effort fallback (SIGKILL itself cannot be caught).
  const stop=()=>activeOperation?.kill("Server shutting down.");
  let closing=false;
  const shutdown=()=>{if(closing)return;closing=true;stop();void Promise.resolve(handle.close()).catch(()=>{});};
  process.stdin.once("end",shutdown);
  process.once("SIGTERM",shutdown);
  process.once("SIGINT",shutdown);
  process.once("exit",()=>{stop();try{activeOperation?.cleanup();}catch{/* No filesystem paths in stdout. */}});
}
