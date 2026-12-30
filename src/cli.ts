#!/usr/bin/env node
import {constants,openSync,closeSync,fstatSync,readSync,writeFileSync,mkdtempSync,linkSync,rmSync} from "node:fs";
import {extname,dirname,join,resolve} from "node:path";
import {parseSubtitles,writeSubtitles} from "./formats.js";
import {checkDocument,formatReport} from "./qc.js";
import {fixDocument} from "./fix.js";
import {generateAss,VERTICAL_1080,VERTICAL_720} from "./assgen.js";
import {BROADCAST_PROFILE,REEL_PROFILE,type Profile,type SubtitleFormat} from "./types.js";
import {checkShapedWidth} from "./shape.js";
import {MAX_DOCUMENT_BYTES,assertProfileValue} from "./limits.js";
const VERSION="2.0.1";
const HELP=`malayalam-caption-kit — offline Malayalam subtitle QC, conservative reflow and vertical ASS
Usage:
  mck check <input.srt|.vtt|.ass> [--format text|json|markdown] [profile flags]
  mck fix <in> <new-out> [profile flags] [--allow-lossy]
  mck convert <in> <new-out.srt|.vtt|.ass> [--allow-lossy]
  mck ass <in> <new-out.ass> [--profile 1080x1920|720x1280] [--karaoke] [--font NAME]
                             [--font-size N] [--margin-x N] [--margin-bottom N] [--allow-lossy]
  mck shape <input.srt|.vtt> --font NAME [--profile 1080x1920|720x1280]
                             [--font-size N] [--margin-x N] [--weight normal|bold] [--format text|json]
  mck stats <file> [profile flags]
  mck --version
Profile flags: --profile reel|broadcast, --max-line N, --max-lines N, --max-cps N,
               --min-gap MS, --min-duration MS
No existing output is overwritten. Use - for stdin or stdout (fix keeps input format;
convert requires an output extension). Exit 0 success, 1 QC errors, 2 invalid input/failure.
`;
const profileFlags=["profile","max-line","max-lines","max-cps","min-gap","min-duration"];
const verticalFlags=["font-size","margin-x","margin-bottom"];
const values=new Set([...profileFlags,...verticalFlags,"format","font","weight"]);
const flagSets:Record<string,Set<string>>={
  check:new Set([...profileFlags,"format"]),stats:new Set(profileFlags),
  shape:new Set(["profile","font","font-size","margin-x","weight","format"]),
  fix:new Set([...profileFlags,"allow-lossy","no-split","no-merge"]),
  convert:new Set(["allow-lossy"]),ass:new Set([...profileFlags,...verticalFlags,"karaoke","font","allow-lossy"])
};
function parseArgs(command:string,args:string[]){
  const options=new Map<string,string|boolean>();const files:string[]=[];
  let positional=false;
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if(a==="--"&&!positional){positional=true;continue;}
    if(!positional&&a.startsWith("--")){
      const f=a.slice(2);if(!flagSets[command]?.has(f)||options.has(f))throw new Error("Unknown or duplicate option: "+a);
      if(values.has(f)){
        const next=args[++i];if(!next||next.startsWith("--"))throw new Error("Missing value for "+a);
        options.set(f,next);
      }else options.set(f,true);
    }else files.push(a);
  }
  const required=command==="check"||command==="stats"||command==="shape"?1:2;
  if(files.length!==required)throw new Error("Wrong number of input/output arguments");
  return {files,options};
}
function profileFrom(opts:Map<string,string|boolean>,vertical=false):Profile{
  const key=opts.get("profile")??(vertical?"1080x1920":"reel");
  if(vertical?key!=="1080x1920"&&key!=="720x1280":key!=="reel"&&key!=="broadcast")throw new Error("Invalid profile");
  const base=key==="broadcast"?BROADCAST_PROFILE:REEL_PROFILE;
  function num(name:string,fallback:number,min:number,max:number,integer=true){
    const raw=opts.get(name);if(raw===undefined)return fallback;
    if(typeof raw!=="string"||!/^\d+(?:\.\d+)?$/u.test(raw))throw new Error("Invalid --"+name);
    const n=Number(raw);assertProfileValue(n,name,min,max,integer);return n;
  }
  const cps=num("max-cps",base.errorGraphemesPerSecond,0.1,200,false);
  return {...base,maxGraphemesPerLine:num("max-line",base.maxGraphemesPerLine,1,200),
    maxLines:num("max-lines",base.maxLines,1,20),warnGraphemesPerSecond:Math.min(base.warnGraphemesPerSecond,cps),
    errorGraphemesPerSecond:cps,minGapMs:num("min-gap",base.minGapMs,0,60_000),
    minCueMs:num("min-duration",base.minCueMs,1,base.maxCueMs)};
}
function verticalProfileFrom(options:Map<string,string|boolean>){
  const base=options.get("profile")==="720x1280"?VERTICAL_720:VERTICAL_1080;
  function pixel(name:string,fallback:number,min:number,max:number){
    const raw=options.get(name);if(raw===undefined)return fallback;
    if(typeof raw!=="string"||!/^\d+$/u.test(raw))throw new Error("Invalid --"+name);
    const value=Number(raw);assertProfileValue(value,name,min,max);return value;
  }
  const margin=pixel("margin-x",base.marginL,0,Math.floor((base.playResX-1)/2));
  return {...base,fontSize:pixel("font-size",base.fontSize,1,base.playResX),
    marginL:margin,marginR:margin,marginV:pixel("margin-bottom",base.marginV,0,base.playResY-1)};
}
function readInput(path:string):string{
  const fd=path==="-"?0:openSync(path,constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));const chunks:Buffer[]=[];let total=0;
  try{
    if(path!=="-"){const st=fstatSync(fd);if(!st.isFile())throw new Error("Input must be a regular file");if(st.size>MAX_DOCUMENT_BYTES)throw new Error("Input exceeds 8 MiB");}
    while(total<=MAX_DOCUMENT_BYTES){
      const buffer=Buffer.alloc(Math.min(65536,MAX_DOCUMENT_BYTES+1-total));const n=readSync(fd,buffer,0,buffer.length,null);
      if(!n)break;total+=n;if(total>MAX_DOCUMENT_BYTES)throw new Error("Input exceeds 8 MiB");
      chunks.push(buffer.subarray(0,n));
    }
    return new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks));
  }finally{if(path!=="-")closeSync(fd);}
}
function writeOutput(path:string,content:string):void{
  if(Buffer.byteLength(content,"utf8")>MAX_DOCUMENT_BYTES)throw new Error("Output exceeds 8 MiB");
  if(path==="-"){process.stdout.write(content);return;}
  // Publish only complete files, exclusively. link() is atomic and fails if
  // the output already exists (including a symlink or original input).
  const target=resolve(path);const temp=mkdtempSync(join(dirname(target),".mck-"));
  try{const file=join(temp,"result");writeFileSync(file,content,{flag:"wx",mode:0o600});linkSync(file,target);}
  finally{rmSync(temp,{recursive:true,force:true});}
}
function formatOf(path:string):SubtitleFormat{
  const ext=extname(path).toLowerCase();
  if(ext===".vtt")return "vtt";
  if(ext===".ass")return "ass";
  if(ext===".srt")return "srt";
  throw new Error("Unsupported output extension");
}
function main(argv:string[]):number{
  const [command,...args]=argv;
  if(command===undefined||command==="--help"||command==="-h"||command==="help"){console.log(HELP);return 0;}
  if(command==="--version"){if(args.length)throw new Error("Unexpected arguments");console.log(VERSION);return 0;}
  if(!flagSets[command])throw new Error("Unknown command: "+command);
  const {files,options}=parseArgs(command,args);
  const lossy=options.has("allow-lossy");
  const doc=parseSubtitles(readInput(files[0]),files[0],lossy);
  if(command==="shape"){
    if(!options.has("font")) throw new Error("Shape check requires --font NAME");
    profileFrom(options,true);
    const weight=options.get("weight")??"bold";
    if(weight!=="normal"&&weight!=="bold")throw new Error("Invalid --weight");
    const report=checkShapedWidth(doc,verticalProfileFrom(options),String(options.get("font")),weight);
    const fmt=options.get("format")??"text";
    if(fmt==="json") console.log(JSON.stringify(report,null,2));
    else if(fmt==="text"){
      console.log(`Pango font preflight: ${report.font} ${report.weight}, ${report.fontSizePx}px; usable width ${report.usableWidthPx}px`);
      for(const l of report.lines) if(!l.fits) console.log(`Cue ${l.cue}, line ${l.line}: ${l.widthPx}px / ${report.usableWidthPx}px${l.fallback?" (font fallback)":""}${l.unknownGlyphs?" (missing glyphs: "+l.unknownGlyphs+")":""}`);
      console.log(`${report.lines.length} lines · ${report.overflow} overflow · ${report.missingGlyphs} missing-glyph lines · ${report.fallbackLines} fallback lines`);
      console.log("Horizontal shaping preflight only; check the final ASS/video in its actual renderer.");
    } else throw new Error("Shape report format must be text or json");
    return report.overflow||report.missingGlyphs||report.fallbackLines?1:0;
  }
  if(command==="check"||command==="stats"){
    const report=checkDocument(doc,profileFrom(options));
    const fmt=options.get("format")??"text";
    if(fmt!=="text"&&fmt!=="json"&&fmt!=="markdown")throw new Error("Invalid report format");
    if(command==="stats")console.log(`${report.cueCount} cues · ${report.summary.error} errors · ${report.summary.warning} warnings · ${report.summary.info} info`);
    else console.log(formatReport(report,fmt));
    return report.summary.error?1:0;
  }
  if(command==="fix"){
    const p=profileFrom(options);
    const result=fixDocument(doc,{profile:p});
    const report=checkDocument(result.document,p);
    if(report.summary.error){console.error(formatReport(report,"text"));return 1;}
    const outFormat=files[1]==="-"?doc.format:formatOf(files[1]);
    if(outFormat!==doc.format)throw new Error("Use convert rather than fix for format changes");
    writeOutput(files[1],writeSubtitles(result.document,outFormat,lossy));
    for(const change of result.changes)console.error(change);
    console.error(`${result.changes.length} change(s); cue timings unchanged.`);
    return 0;
  }
  if(command==="convert"){
    writeOutput(files[1],writeSubtitles(doc,formatOf(files[1]),lossy));return 0;
  }
  if(files[1]!=="-"&&formatOf(files[1])!=="ass")throw new Error("ASS output requires .ass extension");
  const p=profileFrom(options,true);
  if(checkDocument(doc,p).summary.error)throw new Error("Caption QC errors need correction before vertical export");
  writeOutput(files[1],generateAss(doc,{profile:verticalProfileFrom(options),
    karaoke:options.has("karaoke"),font:options.get("font") as string|undefined,reflowProfile:p,allowLossy:lossy}));
  return 0;
}
try{process.exitCode=main(process.argv.slice(2));}
catch(e){console.error(e instanceof Error?e.message:String(e));process.exitCode=2;}
