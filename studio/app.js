const el=id=>document.getElementById(id);
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
let catalog,token,kind="",searchSeq=0,titleBlob,captionBlob,packBlob;
const aliases=new Map();
const safeLink=(href,text)=>{const a=node("a","",text);a.href=href;a.target="_blank";a.rel="noopener noreferrer";return a;};
function notice(id,text){el(id).textContent=text;}
async function json(url){const r=await fetch(url);if(!r.ok)throw Error("Unable to load library");return r.json();}
function titleName(s){return s.replace(/-/g," ").replace(/\b\w/g,c=>c.toUpperCase());}
function selectStyle(kind,id){
  if(kind==="title"){el("title-style").value=id;el("title-style").focus();}
  if(kind==="caption"){el("caption-style").value=id;el("caption-style").focus();}
}
async function loadFonts(){
  for(const [index,font] of catalog.fonts.entries()){
    const name="mckFont"+index;aliases.set(font.family,name);
    for(const weight of ["normal","bold"]){
      if(!font.weights.includes(weight))continue;
      const f=font.files.find(x=>x.path.includes(weight==="bold"?"-Bold":"-Regular"))??font.files[0];
      try{const face=new FontFace(name,`url("/${f.path}")`,{weight:weight==="bold"?"700":"400"});await face.load();document.fonts.add(face);}
      catch{aliases.delete(font.family);break;}
    }
  }
}
function addCard(match){
  const {kind,record:r}=match,family=kind==="font"?r.family:r.font;
  const font=catalog.fonts.find(f=>f.family===family);
  const card=node("article","card"),head=node("div","card-top"),label=node("h3","",kind==="font"?r.family:titleName(r.id));
  head.append(label,node("span","tag",kind));card.append(head);
  const sample=node("div","specimen",el("specimen").value);sample.lang="ml";
  if(aliases.has(family)){sample.style.fontFamily=aliases.get(family);sample.style.fontWeight=r.weight==="bold"?"700":"400";}
  else sample.textContent="Font preview unavailable";
  card.append(sample);
  const body=node("div","card-body");
  body.append(node("span","meta",kind==="font"?r.license:family+" · "+r.weight),
    node("p","",kind==="font"?r.use:kind==="title"?r.genre+" · "+r.effect:r.description));
  const actions=node("div","actions");
  if(kind==="font"){const src=new URL(r.source);if(src.protocol==="https:")actions.append(safeLink(src.href,"Source ↗"));actions.append(safeLink("/"+r.license_file,"License ↗"));for(const f of r.files){const a=safeLink("/"+f.path,"Font ↓");a.download=f.path.split("/").pop();actions.append(a);}}
  else{const choose=node("button","outline","Use "+kind);choose.addEventListener("click",()=>selectStyle(kind,r.id));actions.append(choose);
    const copy=node("button","outline","Copy CLI");copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(r.command);copy.textContent="Copied";}catch{copy.textContent="Copy unavailable";}});actions.append(copy);if(font)actions.append(safeLink("/"+font.license_file,"License ↗"));}
  body.append(actions);card.append(body);el("cards").append(card);
}
async function search(){
  const current=++searchSeq;
  try{const q=new URLSearchParams({q:el("query").value});if(kind)q.set("kind",kind);
    const results=await json("/api/find?"+q);
    if(current!==searchSeq)return;el("cards").replaceChildren();el("result-count").textContent=results.length+" results";
    for(const r of results)addCard(r);
    if(!results.length)el("cards").append(node("p","","No matching fonts or styles. Try a different term."));
  }catch(e){if(current===searchSeq)notice("result-count",e.message);}
}
async function post(path,payload){
  const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json","X-MCK-Token":token},body:JSON.stringify(payload)});
  if(!response.ok){let e={error:"Operation failed"};try{e=await response.json();}catch{}throw Error(e.error);}
  return response;
}
async function renderTitle(){
  const button=el("render");button.disabled=true;el("title-result").hidden=true;notice("title-status","Rendering locally…");
  try{const r=await post("/api/title",{text:el("title-text").value,style:el("title-style").value,profile:el("title-profile").value});
    if(titleBlob)URL.revokeObjectURL(titleBlob);titleBlob=URL.createObjectURL(await r.blob());
    el("title-image").src=titleBlob;el("title-download").href=titleBlob;el("title-result").hidden=false;notice("title-status","Actual PNG generated. Review before using in video.");
  }catch(e){notice("title-status",e.message);}finally{button.disabled=false;}
}
async function caption(mode){
  for(const id of ["caption-check","caption-export"])el(id).disabled=true;el("caption-report").hidden=true;el("caption-download").hidden=true;notice("caption-status","Checking locally…");
  try{const r=await post("/api/captions",{mode,text:el("caption-text").value,style:el("caption-style").value,format:el("caption-format").value,profile:el("caption-profile").value});
    if(mode==="check"){const report=await r.json();notice("caption-status",`${report.cueCount} cues · ${report.summary.error} errors · ${report.summary.warning} warnings`);el("caption-report").textContent=JSON.stringify(report,null,2);el("caption-report").hidden=false;}
    else{if(captionBlob)URL.revokeObjectURL(captionBlob);captionBlob=URL.createObjectURL(await r.blob());el("caption-download").href=captionBlob;el("caption-download").hidden=false;notice("caption-status","Measured ASS export ready. Check final renderer output.");}
  }catch(e){notice("caption-status",e.message);}finally{for(const id of ["caption-check","caption-export"])el(id).disabled=false;}
}
async function recommend(kind){
  const id=kind==="title"?"recommend-title":"recommend-caption",button=el(id),
    resultId=kind==="title"?"recommend-title-result":"caption-report";
  button.disabled=true;el(resultId).hidden=true;
  try{
    const r=await post("/api/recommend",{kind,text:el(kind==="title"?"title-text":"caption-text").value,
      mood:el("mood").value,profile:el(kind==="title"?"title-profile":"caption-profile").value,format:el("caption-format").value});
    const j=await r.json(),candidate=j.results.find(x=>x.viable);
    if(candidate)el(kind==="title"?"title-style":"caption-style").value=candidate.style;
    el(resultId).textContent=j.results.map(x=>`${x.viable?"✓":"×"} ${titleName(x.style)} · ${x.font} · ${x.viable?x.fontSize+"px":""} ${x.reason}`).join("\n");
    el(resultId).hidden=false;
  }catch(e){el(resultId).textContent=e.message;el(resultId).hidden=false;}finally{button.disabled=false;}
}
async function exportPack(){
  const b=el("pack");b.disabled=true;el("pack-download").hidden=true;
  if(el("title-profile").value!==el("caption-profile").value){notice("pack-status","Choose the same frame for title and caption.");b.disabled=false;return;}
  notice("pack-status","Building and verifying pack locally…");
  try{const r=await post("/api/pack",{titleText:el("title-text").value,captions:el("caption-text").value,
      titleStyle:el("title-style").value,captionStyle:el("caption-style").value,format:el("caption-format").value,profile:el("title-profile").value});
    if(packBlob)URL.revokeObjectURL(packBlob);packBlob=URL.createObjectURL(await r.blob());
    el("pack-download").href=packBlob;el("pack-download").hidden=false;notice("pack-status","Verified ZIP ready. Review final video before publishing.");
  }catch(e){notice("pack-status",e.message);}finally{b.disabled=false;}
}
(async()=>{
  try{[catalog,{token}]=await Promise.all([json("/api/catalog"),json("/api/session")]);
    for(const [id,n] of [["font-count",catalog.fonts.length],["caption-count",catalog.caption_styles.length],["title-count",catalog.title_styles.length]])el(id).textContent=n;
    for(const [id,records] of [["title-style",catalog.title_styles],["caption-style",catalog.caption_styles]])for(const r of records){const o=node("option","",titleName(r.id)+" · "+r.font);o.value=r.id;el(id).append(o);}
    await loadFonts();await search();
    el("query").addEventListener("input",search);el("specimen").addEventListener("input",search);
    for(const b of el("tabs").querySelectorAll("button"))b.addEventListener("click",()=>{kind=b.dataset.kind;for(const other of el("tabs").querySelectorAll("button"))other.setAttribute("aria-pressed",String(other===b));search();});
    el("render").addEventListener("click",renderTitle);el("recommend-title").addEventListener("click",()=>recommend("title"));el("recommend-caption").addEventListener("click",()=>recommend("caption"));el("pack").addEventListener("click",exportPack);el("caption-check").addEventListener("click",()=>caption("check"));el("caption-export").addEventListener("click",()=>caption("export"));
  }catch(e){notice("result-count",e.message);}
})();
