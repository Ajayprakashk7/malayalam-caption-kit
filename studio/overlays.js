"use strict";
// Only the bounded, stored ZIP format emitted by our native packer is accepted.
const $=id=>document.getElementById(id);
const hosted=document.documentElement.dataset.hosted==="true"||location.hostname!=="127.0.0.1";
const set=(id,t)=>{$(id).textContent=t;};
const decoder=new TextDecoder("utf-8",{fatal:true});
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
let token="",revision=0,active=null,urls=[],detailRevision=0,detailPicture=null,selectedPicture=null;
function reset(){
  for(const url of urls)URL.revokeObjectURL(url);urls=[];active=null;
  selectedPicture=null;clearInk();
  $("proof").hidden=true;$("cue-image").removeAttribute("src");$("download").removeAttribute("href");
  $("placements").replaceChildren();set("proof-kind","Awaiting archive");
}
function createUrl(bytes,type){const u=URL.createObjectURL(new Blob([bytes],{type}));urls.push(u);return u;}
function check(ok,message){if(!ok)throw Error(message);}
function unpack(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),map=new Map();let offset=0;
  while(offset+30<=bytes.length&&view.getUint32(offset,true)===0x04034b50){
    const size=view.getUint32(offset+18,true),nameLength=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true);
    check(view.getUint16(offset+6,true)===0&&view.getUint16(offset+8,true)===0&&view.getUint32(offset+22,true)===size,"Unexpected ZIP format");
    const start=offset+30+nameLength+extra,end=start+size;
    check(end<=bytes.length&&nameLength>0&&map.size<64,"Invalid ZIP bounds");
    const name=decoder.decode(bytes.subarray(offset+30,offset+30+nameLength));
    check(/^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/.test(name)&&!name.split("/").some(n=>n==="."||n==="..")&&!map.has(name),"Invalid ZIP member");
    map.set(name,bytes.subarray(start,end));offset=end;
  }
  check(offset+4<=bytes.length&&view.getUint32(offset,true)===0x02014b50,"Invalid ZIP directory");
  return map;
}
async function verify(response,receipt,expected){
  check(response.ok&&receipt?.schema_version===1&&["portable-cue-overlay","portable-cue-overlay-sample"].includes(receipt.kind)&&
    Number.isSafeInteger(receipt.bytes)&&receipt.bytes>0&&receipt.bytes<=8*1024*1024&&/^[a-f0-9]{64}$/.test(receipt.sha256),"Invalid archive receipt");
  const bytes=new Uint8Array(await response.arrayBuffer());
  check(bytes.length===receipt.bytes&&await sha(bytes)===receipt.sha256,"Archive checksum mismatch");
  const members=unpack(bytes),json=name=>JSON.parse(decoder.decode(members.get(name)));
  const manifest=json("manifest.json");
  check(manifest.kind==="portable-cue-overlay"&&manifest.files.length===members.size-1&&
    manifest.profile===receipt.profile&&manifest.frameRate===receipt.frameRate&&manifest.cueCount===receipt.cueCount&&manifest.uniqueArtworkCount===receipt.uniqueArtworkCount,"Archive metadata mismatch");
  const seen=new Set();
  for(const f of manifest.files){
    const data=members.get(f.path);
    check(f.path!=="manifest.json"&&!seen.has(f.path)&&data&&data.length===f.bytes&&await sha(data)===f.sha256,"Archive member checksum mismatch");
    seen.add(f.path);
  }
  const p=json("placement.json"),r=json("style-recipe.json");
  check(p.cues.length===manifest.cueCount&&p.artworks.length===manifest.uniqueArtworkCount&&p.width+"x"+p.height===manifest.profile&&
    p.frameRate.numerator/(p.frameRate.denominator||1)>0&&Number.isSafeInteger(p.frameCount)&&p.frameCount>0&&p.frameCount<=36000&&
    r.preflight.fontIntegrity==="verified-bundled"&&!r.preflight.missingGlyphs&&!r.preflight.fallbackLines&&!r.preflight.overflow,"Invalid placement or fit receipt");
  const frame=ms=>Math.ceil(ms*p.frameRate.numerator/(1000*p.frameRate.denominator));
  check(p.frameCount===frame(p.sourceDurationMs)&&String(p.frameRate.numerator)+(p.frameRate.denominator===1?"":"/"+p.frameRate.denominator)===receipt.frameRate,"Frame-rate receipt mismatch");
  if(expected)check(expected.profile===receipt.profile&&expected.fps===receipt.frameRate&&expected.durationMs===p.sourceDurationMs&&
    expected.captionStyle===r.preset&&decoder.decode(members.get("source/captions."+expected.format))===expected.captions.replace(/^\uFEFF/,""),"Native archive does not match requested inputs");
  const pictures=new Map();
  for(const a of p.artworks){
    const data=members.get(a.file),b=a.alpha.bounds;
    check(/^overlays\/cue-\d{3}\.png$/.test(a.file)&&!pictures.has(a.file)&&data&&await sha(data)===a.sha256&&
      a.alpha.width===p.width&&a.alpha.height===p.height&&a.alpha.transparentPixels>0&&a.alpha.visiblePixels>0&&
      b.left>=r.safe.left&&b.right<=r.safe.right&&b.top>=r.safe.top&&b.bottom<=r.safe.bottom,"Invalid artwork receipt");
    pictures.set(a.file,{data,alpha:a.alpha});
  }
  let end=0;
  for(const c of p.cues){
    check(pictures.has(c.file)&&Number.isSafeInteger(c.startFrame)&&Number.isSafeInteger(c.endFrameExclusive)&&c.startFrame>=end&&
      c.endFrameExclusive>c.startFrame&&c.endFrameExclusive<=p.frameCount&&c.startFrame===frame(c.startMs)&&c.endFrameExclusive===frame(c.endMs),"Invalid cue placement");
    end=c.endFrameExclusive;
  }
  const text=decoder.decode(members.get("captions.srt")).trimEnd().split(/\n{2,}/).map(block=>block.split("\n").slice(2).join("\n"));
  check(text.length===p.cues.length,"Editable cue count mismatch");
  return {bytes,receipt,placement:p,recipe:r,pictures,text};
}
function show(data,sample){
  reset();active=data;
  for(const picture of data.pictures.values())picture.url=createUrl(picture.data,"image/png");
  $("download").href=createUrl(data.bytes,"application/zip");
  $("download").download=sample?"cue-overlays-synthetic-sample.zip":"cue-overlays.zip";
  const p=data.placement;
  $("frame").max=p.frameCount-1;
  $("placements").replaceChildren(...p.cues.map(c=>{
    const row=document.createElement("tr"),first=document.createElement("td"),button=document.createElement("button");
    button.textContent=c.cue;button.setAttribute("aria-label","Inspect cue "+c.cue);button.dataset.cue=c.cue;button.addEventListener("click",()=>seek(c.startFrame));first.append(button);row.append(first);
    for(const value of [c.startMs+"–"+c.endMs,c.startFrame+"–"+c.endFrameExclusive]){const cell=document.createElement("td");cell.textContent=value;row.append(cell);}return row;
  }));
  set("receipt",p.cues.length+" cues · "+p.artworks.length+" unique PNGs · "+p.width+" × "+p.height+" · "+data.receipt.frameRate+" fps · "+p.frameCount+" frames");
  set("digest",data.receipt.sha256);set("proof-kind",sample?"Fixed native sample":"Verified local result");
  set("proof-status","Archive and every declared member verified. Inspect timing and actual footage before use.");
  $("proof").hidden=false;seek(p.cues[0].startFrame);
}
function clearInk(){
  detailRevision++;detailPicture=null;
  const canvas=$("ink-canvas");canvas.width=1;canvas.height=1;canvas.hidden=true;
  $("ink-gap").hidden=false;set("ink-gap","No artwork on this frame.");
  set("ink-description","The full-frame preview above stays visible for placement context. Crop is for inspection only; exported PNG stays full frame.");
}
async function inspectInk(picture){
  if(!$("ink-detail").open){clearInk();return;}
  if(!picture){clearInk();return;}
  if(picture===detailPicture)return;
  clearInk();detailPicture=picture;
  const rev=detailRevision,b=picture.alpha.bounds,pad=12;
  const left=Math.max(0,b.left-pad),top=Math.max(0,b.top-pad);
  const width=Math.min(picture.alpha.width,b.right+pad+1)-left,height=Math.min(picture.alpha.height,b.bottom+pad+1)-top;
  set("ink-gap","Loading native caption pixels…");
  try{
    const image=new Image();image.src=picture.url;await image.decode();
    if(rev!==detailRevision||selectedPicture!==picture||!$("ink-detail").open)return;
    if(image.naturalWidth!==picture.alpha.width||image.naturalHeight!==picture.alpha.height)throw Error("Artwork dimensions mismatch");
    const canvas=$("ink-canvas");canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
    ctx.imageSmoothingEnabled=false;ctx.drawImage(image,left,top,width,height,0,0,width,height);
    canvas.hidden=false;$("ink-gap").hidden=true;
    canvas.setAttribute("aria-label","Native caption ink crop, "+width+" by "+height+" source pixels");
    set("ink-description",width+" × "+height+" source pixels around measured ink bounds. Native size where space permits; smaller viewports scale down. Full-frame PNG and placement are unchanged.");
  }catch(e){if(rev===detailRevision){set("ink-gap","Caption detail unavailable.");detailPicture=null;}}
}
function seek(frame){
  if(!active)return;
  const p=active.placement,f=Math.max(0,Math.min(p.frameCount-1,Number(frame)));
  $("frame").value=f;set("frame-number",f);
  const index=p.cues.findIndex(c=>f>=c.startFrame&&f<c.endFrameExclusive),cue=p.cues[index],picture=cue&&active.pictures.get(cue.file);
  selectedPicture=picture??null;inspectInk(selectedPicture);
  $("cue-image").hidden=!picture;
  if(picture)$("cue-image").src=picture.url;else $("cue-image").removeAttribute("src");
  set("active-cue",cue?"Cue "+cue.cue:"Uncovered gap");
  set("cue-text",cue?active.text[index]:"No artwork on this frame.");
  for(const b of $("placements").querySelectorAll("button"))if(Number(b.dataset.cue)===cue?.cue)b.setAttribute("aria-current","true");else b.removeAttribute("aria-current");
  const r=active.recipe,values=[["Native font",r.font+" · "+r.weight],["Actual fit",r.fontSizePx+" px (requested "+r.requestedFontSizePx+")"],["Preflight","Verified bundled · no missing/substituted glyphs · no overflow"],["Alpha bounds",picture?Object.entries(picture.alpha.bounds).map(([k,v])=>k+" "+v).join(" · "):"No artwork"]];
  $("fit").replaceChildren(...values.flatMap(([k,v])=>{const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=k;dd.textContent=v;return [dt,dd];}));
}
async function sample(){
  const rev=++revision;reset();set("proof-status","Verifying fixed native sample…");
  try{
    const manifest=await fetch("./overlay-sample/manifest.json",{cache:"no-store"}),receipt=await manifest.json();
    const result=await verify(await fetch("./overlay-sample/overlays.zip",{cache:"no-store"}),receipt);
    if(rev===revision)show(result,true);
  }catch(e){if(rev===revision)set("proof-status",e.message);}
}
async function build(){
  if(hosted||!token)return;
  const rev=++revision,button=$("build");button.disabled=true;reset();set("status","Rendering locally…");set("proof-status","Awaiting native result.");
  try{
    const args={captions:$("caption-source").value,format:$("format").value,captionStyle:$("style").value,profile:$("profile").value,fps:$("fps").value,durationMs:Number($("duration").value)};
    check(Number.isSafeInteger(args.durationMs)&&args.durationMs>=1&&args.durationMs<=600000&&new TextEncoder().encode(args.captions).length<=48000,"Check duration and subtitle input limits");
    const res=await fetch("/api/cue-overlays",{method:"POST",headers:{"Content-Type":"application/json","X-MCK-Token":token},body:JSON.stringify(args)});
    if(!res.ok)throw Error((await res.json()).error||"Native render refused");
    const receipt=JSON.parse(res.headers.get("X-MCK-Overlay-Receipt")||"null");
    check(res.headers.get("content-type")==="application/zip"&&res.headers.get("X-MCK-SHA256")===receipt?.sha256,"Unexpected response");
    const result=await verify(res,receipt,args);
    if(rev===revision){show(result,false);set("status","Native artwork verified. Download the ZIP.");}
  }catch(e){if(rev===revision){set("status",e.message);set("proof-status","No verified archive for these inputs.");}}
  finally{button.disabled=false;}
}
async function init(){
  $("local-controls").hidden=hosted;$("public-controls").hidden=!hosted;set("mode",hosted?"Public gallery · fixed example":"Offline · native studio");
  $("frame").addEventListener("input",()=>seek($("frame").value));$("prev").addEventListener("click",()=>seek(Number($("frame").value)-1));$("next").addEventListener("click",()=>seek(Number($("frame").value)+1));
  for(const b of document.querySelectorAll(".backgrounds button"))b.addEventListener("click",()=>{for(const other of document.querySelectorAll(".backgrounds button"))other.setAttribute("aria-pressed",String(other===b));$("canvas").dataset.bg=b.dataset.bg;$("ink-view").dataset.bg=b.dataset.bg;});
  $("ink-detail").addEventListener("toggle",()=>inspectInk(selectedPicture));
  if(!hosted){
    try{
      const [catalog,session]=await Promise.all([fetch("/api/catalog").then(r=>r.json()),fetch("/api/session").then(r=>r.json())]);
      token=session.token;check(/^[a-f0-9]{48}$/.test(token),"Local studio session unavailable");
      for(const style of catalog.caption_styles){const option=document.createElement("option");option.value=style.id;option.textContent=style.id+" · "+style.font;$("style").append(option);}
      $("style").value="classic";$("build").disabled=false;set("status","Ready. The fixed sample is not your current render.");
      $("build").addEventListener("click",build);$("sample-reset").addEventListener("click",sample);
      for(const id of ["caption-source","format","style","profile","fps","duration"])$(id).addEventListener("input",()=>{revision++;reset();set("status","Inputs changed. Build a fresh ZIP.");set("proof-status","No verified archive for these inputs.");});
    }catch(e){set("status",e.message);}
  }
  await sample();
}
window.addEventListener("pagehide",()=>{for(const url of urls)URL.revokeObjectURL(url);});
init();
