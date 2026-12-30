#!/usr/bin/env node
/** Model-neutral one-shot bridge using the same real local MCP transport.
 * No direct worker execution, model call, arbitrary path, or network server. */
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {TextDecoder} from "node:util";

const REQUEST_MAX=128*1024, META_MAX=512*1024, RESPONSE_MAX=9_950_000;
const asObject=v=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const sha=value=>createHash("sha256").update(value).digest("hex");
const INVALID_REQUEST="INVALID_REQUEST", TOOL_FAILED="TOOL_FAILED", TRANSPORT_FAILED="TRANSPORT_FAILED", CANCELLED="CANCELLED";
function fail(code){throw new Error(code);}
function validEnvelope(value){
  return asObject(value)&&Object.keys(value).length===2&&Object.hasOwn(value,"tool")&&Object.hasOwn(value,"arguments")&&
    typeof value.tool==="string"&&/^mck_[a-z0-9_]{1,64}$/u.test(value.tool)&&asObject(value.arguments);
}
async function readRequest(){
  let total=0;const chunks=[];
  const timer=setTimeout(()=>process.stdin.destroy(new Error(INVALID_REQUEST)),5000);
  try{
    for await(const part of process.stdin){
      total+=part.length;if(total>REQUEST_MAX)fail(INVALID_REQUEST);
      chunks.push(part);
    }
    const parsed=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks)));
    if(!validEnvelope(parsed))fail(INVALID_REQUEST);
    return parsed;
  }catch{fail(INVALID_REQUEST);}finally{clearTimeout(timer);}
}
function validateArtifact(result,body,mode){
  const assets=result.content?.filter(c=>c.type==="image"||c.type==="resource")??[];
  if(!assets.length)return null;
  if(assets.length!==1)fail(TOOL_FAILED);
  const asset=assets[0];
  const info=asset.type==="image"?{mimeType:asset.mimeType,base64:asset.data}:{
    mimeType:asset.resource?.mimeType,base64:asset.resource?.blob};
  const {mimeType,base64}=info;
  const limit=mimeType==="image/png"?4*1024*1024:mimeType==="application/zip"?7*1024*1024:0;
  if(!limit||typeof base64!=="string"||base64.length>Math.ceil(limit/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/u.test(base64))fail(TOOL_FAILED);
  const bytes=Buffer.from(base64,"base64");
  if(!bytes.length||bytes.length>limit||bytes.toString("base64")!==base64||
    body.mimeType!==mimeType||body.bytes!==bytes.length||body.sha256!==sha(bytes))fail(TOOL_FAILED);
  const magic=mimeType==="image/png"?Buffer.from([137,80,78,71,13,10,26,10]):Buffer.from([80,75,3,4]);
  if(!bytes.subarray(0,magic.length).equals(magic))fail(TOOL_FAILED);
  if(mimeType==="image/png"&&(bytes.length<24||bytes.readUInt32BE(16)!==body.width||bytes.readUInt32BE(20)!==body.height))fail(TOOL_FAILED);
  return {included:mode,mimeType,bytes:bytes.length,sha256:body.sha256,...(mode?{base64}:{})};
}
async function run(){
  const argv=process.argv.slice(2),[command,...flags]=argv;
  const mode=flags.includes("--include-binary");
  if(!["schema","call"].includes(command)||flags.some(v=>!["--include-binary","--include-text"].includes(v))||
    new Set(flags).size!==flags.length||(command==="schema"&&flags.length))fail(INVALID_REQUEST);
  const request=command==="call"?await readRequest():null;
  if(request&&mode&&!["mck_render_title","mck_render_title_lockup","mck_build_production_pack","mck_build_editor_pack","mck_build_cue_overlay_pack"].includes(request.tool))fail(INVALID_REQUEST);
  if(request&&flags.includes("--include-text")&&!["mck_export_captions","mck_inspect_glyphs"].includes(request.tool))fail(INVALID_REQUEST);
  if(request?.tool==="mck_inspect_glyphs"&&flags.includes("--include-text")!==(request.arguments.includeText===true))fail(INVALID_REQUEST);
  if(["mck_build_production_pack","mck_build_editor_pack","mck_build_cue_overlay_pack"].includes(request?.tool)&&request.arguments.includeArchive===true&&!mode)fail(INVALID_REQUEST);
  if(["mck_build_production_pack","mck_build_editor_pack","mck_build_cue_overlay_pack"].includes(request?.tool)&&mode&&request.arguments.includeArchive!==true)fail(INVALID_REQUEST);
  // No arbitrary env/command/path in input. Explicitly propagate only temp
  // root and ordinary locale/path vars, never API keys or Node preload flags.
  const env={};
  for(const key of ["HOME","USERPROFILE","PATH","SystemRoot","WINDIR","LANG","LC_ALL","TMPDIR","TEMP","TMP"]){
    if(typeof process.env[key]==="string")env[key]=process.env[key];
  }
  const client=new Client({name:"mck-json-invoke",version:"1.0.0"});
  const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL("./server.mjs",import.meta.url))],
    env,stderr:"ignore",maxBufferSize:RESPONSE_MAX});
  const controller=new AbortController();
  const stop=()=>controller.abort();
  process.once("SIGINT",stop);process.once("SIGTERM",stop);
  const timer=setTimeout(stop,35_000);
  try{
    await client.connect(transport,{signal:controller.signal,timeout:10_000});
    const list=await client.listTools({}, {signal:controller.signal,timeout:8_000});
    if(list.nextCursor)fail(TRANSPORT_FAILED);
    if(!request)return {schemaVersion:1,ok:true,transport:"local-stdio",tools:list.tools};
    if(!list.tools.some(t=>t.name===request.tool))fail(INVALID_REQUEST);
    const result=await client.callTool({name:request.tool,arguments:request.arguments},{signal:controller.signal,timeout:30_000});
    if(result.isError){
      const fit=result.structuredContent?.fitFailure;
      // Only our bounded, text-free typed caption diagnostic is forwarded.
      // Other errors retain stable generic code; never reflect raw text.
      if(asObject(fit)&&fit.schemaVersion===1&&["CAPTION_GLYPH_COVERAGE","CAPTION_HORIZONTAL_OVERFLOW","TITLE_GLYPH_COVERAGE","TITLE_EMPTY_INK","TITLE_ART_BOUNDS","TITLE_INK_OVERFLOW"].includes(fit.code)&&fit.sourceChanged===false&&fit.artifactCreated===false&&Buffer.byteLength(JSON.stringify(fit))<16384){
        const err=new Error(TOOL_FAILED);err.fitFailure=fit;throw err;
      }
      fail(TOOL_FAILED);
    }
    if(!asObject(result.structuredContent))fail(TOOL_FAILED);
    const body={...result.structuredContent};
    const artifact=validateArtifact(result,body,mode);
    if((["mck_render_title","mck_render_title_lockup"].includes(request.tool)||mode)&&!artifact)fail(TOOL_FAILED);
    if(typeof body.ass==="string"){
      const bytes=Buffer.from(body.ass);
      if(bytes.length!==body.bytes||sha(bytes)!==body.sha256)fail(TOOL_FAILED);
      body.textIncluded=flags.includes("--include-text");
      if(!body.textIncluded)delete body.ass;
    }
    if(Buffer.byteLength(JSON.stringify(body))>META_MAX)fail(TOOL_FAILED);
    return {schemaVersion:1,ok:true,tool:request.tool,result:body,...(artifact?{artifact}:{})};
  }catch(err){
    if(controller.signal.aborted)fail(CANCELLED);
    if(err instanceof Error&&[INVALID_REQUEST,TOOL_FAILED].includes(err.message))throw err;
    fail(TRANSPORT_FAILED);
  }finally{
    clearTimeout(timer);process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop);
    // SDK close ends stdio; server owns worker cancellation and temp cleanup.
    await client.close().catch(()=>{});
  }
}
try{
  const reply=JSON.stringify(await run());
  if(Buffer.byteLength(reply)>RESPONSE_MAX)fail(TOOL_FAILED);
  process.stdout.write(reply+"\n");
}catch(e){
  const allowed=[INVALID_REQUEST,TOOL_FAILED,TRANSPORT_FAILED,CANCELLED];
  const code=e instanceof Error&&allowed.includes(e.message)?e.message:TRANSPORT_FAILED;
  process.stdout.write(JSON.stringify({schemaVersion:1,ok:false,error:{code,...(code===TOOL_FAILED&&e?.fitFailure?{fitFailure:e.fitFailure}:{})}})+"\n");
  process.exitCode=code===TOOL_FAILED?1:2;
}
