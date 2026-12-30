const el=id=>document.getElementById(id);
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const hosted=location.hostname!=="127.0.0.1"&&location.hostname!=="localhost"||document.documentElement.dataset.hosted==="true";
let catalog,token,kind="",searchSeq=0,titleBlob,captionBlob,packBlob,titleRev=0,captionRev=0,packRev=0;
const aliases=new Map();
const safeLink=(href,text)=>{const a=node("a","",text);a.href=href;a.target="_blank";a.rel="noopener noreferrer";return a;};
function notice(id,text){el(id).textContent=text;}
async function json(url){const r=await fetch(url);if(!r.ok)throw Error("Unable to load library");return r.json();}
function searchStatic(q,k){
  if(q.length>200)throw Error("Search is limited to 200 characters.");
  const words=q.normalize("NFC").toLocaleLowerCase().trim().split(/\s+/u).filter(Boolean);
  return [...catalog.fonts.map(record=>({kind:"font",record})),...catalog.caption_styles.map(record=>({kind:"caption",record})),...catalog.title_styles.map(record=>({kind:"title",record}))]
    .filter(item=>(!k||item.kind===k)&&words.every(word=>JSON.stringify(item.record).normalize("NFC").toLocaleLowerCase().includes(word)));
}
function downloadText(filename,value){
  const url=URL.createObjectURL(new Blob([value],{type:"text/plain;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function hostedCommands(){
  if(!hosted)return;
  const format=el("caption-format").value;
  const title=el("title-style").value,caption=el("caption-style").value;
  const tp=el("title-profile").value,cp=el("caption-profile").value;
  const input="captions."+format;
  el("title-command").textContent="mck title title.txt title.png --title-style "+title+" --profile "+tp;
  el("caption-command").textContent="mck ass "+input+" captions.ass --typography "+caption+" --profile "+cp+" --fit";
  el("pack-command").textContent=tp===cp?"mck pack title.txt "+input+" typography-pack.zip "+title+" "+caption+" "+tp:"Choose the same frame in both editors.";
}
async function refreshPublicSource(){
  const status=el("source-freshness");status.hidden=false;
  try{
    const source=await json("./site-source.json");
    const revision=source.sourceCommit?.slice(0,8)||"unknown";
    status.textContent="Gallery source: "+revision+" · "+source.fonts+" licensed families";
    try{
      const r=await fetch("https://api.github.com/repos/Ajayprakashk7/malayalam-caption-kit/releases/latest",{signal:AbortSignal.timeout(5000)});
      if(r.ok){const release=await r.json();if(typeof release.tag_name==="string")status.textContent+=" · latest released package "+release.tag_name.slice(0,70);}
    }catch{/* Current gallery source remains visible if GitHub is unavailable. */}
  }catch{status.textContent="Gallery source revision unavailable";}
}
function setupHosted(){
  if(!hosted)return;
  el("environment-label").textContent="Public gallery";void refreshPublicSource();
  el("host-notice").hidden=false;el("empty-stage").querySelector("p").textContent="Native-rendered example. Download your text and use the local production command to render your own.";
  for(const id of ["native-title-actions","native-caption-actions","pack"])el(id).hidden=true;
  for(const id of ["host-title","host-caption","host-pack"])el(id).hidden=false;
  el("save-title-input").addEventListener("click",()=>downloadText("title.txt",el("title-text").value));
  el("save-caption-input").addEventListener("click",()=>downloadText("captions."+el("caption-format").value,el("caption-text").value));
  for(const [button,command] of [["copy-title-command","title-command"],["copy-caption-command","caption-command"],["copy-pack-command","pack-command"]])el(button).addEventListener("click",async()=>{
    try{await navigator.clipboard.writeText(el(command).textContent);notice(button,"Copied");}catch{notice(button,"Copy unavailable");}
  });
  document.querySelectorAll('a[href="./api/catalog"]').forEach(a=>a.href="./catalog.json");
  const jsonLink=document.querySelector('a[href^="./api/find"], .ai a');if(jsonLink){jsonLink.href="./catalog.json";jsonLink.textContent="Open catalog JSON";}
  hostedCommands();
}
function titleName(s){return s.replace(/-/g," ").replace(/\b\w/g,c=>c.toUpperCase());}
function setTheme(dark){
  document.documentElement.dataset.theme=dark?'dark':'light';
  el('theme-toggle').setAttribute('aria-pressed',String(dark));
  el('theme-toggle').textContent=dark?'Light mode':'Dark mode';
}
function resetTitle(){
  titleRev++;
  el('title-result').hidden=true;el('empty-stage').hidden=activeMode!=="title";
  el('recommend-title-result').hidden=true;
  notice('title-status','');
  if(titleBlob){URL.revokeObjectURL(titleBlob);titleBlob=undefined;}
}
function resetCaption(){
  captionRev++;
  el('caption-report').hidden=true;el('caption-download').hidden=true;
  notice('caption-status','');
  if(captionBlob){URL.revokeObjectURL(captionBlob);captionBlob=undefined;}
}
function resetPack(){
  packRev++;
  el('pack-download').hidden=true;notice('pack-status','');
  if(packBlob){URL.revokeObjectURL(packBlob);packBlob=undefined;}
}
function showView(view){
  const editor=view==="editor";
  el("collection-intro").hidden=editor;
  el("library-view").hidden=editor;
  el("editor-view").hidden=!editor;
  el("nav-library").toggleAttribute("aria-current",!editor);
  el("nav-editor").toggleAttribute("aria-current",editor);
  if(editor)el("nav-editor").setAttribute("aria-current","page");else el("nav-library").setAttribute("aria-current","page");
}
let activeMode="title",featuredIndex=1;
function updateStage(){
  const title=activeMode==="title",caption=activeMode==="caption";
  el("stage-title").textContent=title?"Title preview":caption?"Caption specimen":"Production summary";
  el("stage-meta").textContent=title?(hosted?"Rendered example":"Native PNG renderer"):caption?"Typeface preview":"Verified archive export";
  el("caption-stage").hidden=!caption;el("pack-stage").hidden=activeMode!=="pack";
  el("empty-stage").hidden=!title||!!titleBlob;
  el("title-result").hidden=!title||!titleBlob;
  const ts=el("title-style").value,cs=el("caption-style").value;
  el("stage-poster").dataset.title=ts;
  el("stage-poster").setAttribute("aria-label",titleName(ts)+" native-rendered title example");
  hostedCommands();
  const style=catalog?.caption_styles.find(x=>x.id===cs),sample=el("caption-stage-text");
  const cue=el("caption-text").value.split(/\r?\n/).find(line=>/[\u0d00-\u0d7f]/u.test(line));
  sample.textContent=cue||"കേരളത്തിന്റെ കഥകൾ";
  if(style&&aliases.has(style.font)){sample.style.fontFamily=aliases.get(style.font);sample.style.fontWeight=style.weight==="bold"?"700":"400";}
  else sample.textContent="Font preview unavailable";
  el("pack-title-label").textContent=titleName(ts);el("pack-caption-label").textContent=titleName(cs);
  el("pack-frame-label").textContent=el("title-profile").value===el("caption-profile").value?el("title-profile").value:"Frame mismatch — select the same frame in both editors";
}
function featureFont(step){
  featuredIndex=(featuredIndex+step+catalog.fonts.length)%catalog.fonts.length;
  const r=catalog.fonts[featuredIndex],poster=document.querySelector(".poster-word");
  el("featured-family").textContent=r.family;
  if(aliases.has(r.family)){poster.style.fontFamily=aliases.get(r.family);poster.style.fontWeight=r.weights.includes("bold")?"700":"400";poster.textContent="അക്ഷരങ്ങൾ";}
  else poster.textContent="Preview unavailable";
}
function showEditor(mode){
  activeMode=mode;
  for(const b of document.querySelectorAll('.editor-nav button'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  for(const m of ['title','caption','pack'])el('panel-'+m).hidden=m!==mode;updateStage();
}
function selectStyle(kind,id){
  if(location.hash!=="#editor")location.hash="editor";showView("editor");showEditor(kind);
  if(kind==="title"){el("title-style").value=id;resetTitle();resetPack();updateStage();el("title-style").focus();}
  if(kind==="caption"){el("caption-style").value=id;resetCaption();resetPack();updateStage();el("caption-style").focus();}
}
async function loadFonts(){
  for(const [index,font] of catalog.fonts.entries()){
    const name="mckFont"+index;aliases.set(font.family,name);
    for(const weight of ["normal","bold"]){
      if(!font.weights.includes(weight))continue;
      const f=font.files.find(x=>x.path.includes(weight==="bold"?"-Bold":"-Regular"))??font.files[0];
      try{const face=new FontFace(name,`url("./${f.path}")`,{weight:weight==="bold"?"700":"400"});await face.load();document.fonts.add(face);}
      catch{aliases.delete(font.family);break;}
    }
  }
}
function addCard(match){
  const {kind,record:r}=match,family=kind==="font"?r.family:r.font;
  const font=catalog.fonts.find(f=>f.family===family);
  const card=node("article","card");card.dataset.kind=kind;const head=node("div","card-top"),label=node("h3","",kind==="font"?r.family:titleName(r.id));
  head.append(label,node("span","tag",kind));card.append(head);
  if(kind==="title"&&["ember","noir","heritage","electric","ink","graphic","monsoon","press","archive","brush"].includes(r.id)){
    const reference=node("div","title-thumb");
    reference.dataset.title=r.id;reference.setAttribute("role","img");
    reference.setAttribute("aria-label",titleName(r.id)+" native-rendered example using sample text");
    card.append(reference);
  }
  const sample=node("div","specimen",el("specimen").value);sample.lang="ml";
  if(aliases.has(family)){sample.dataset.loaded="true";sample.style.fontFamily=aliases.get(family);sample.style.fontWeight=r.weight==="bold"?"700":"400";}
  else sample.textContent="Font preview unavailable";
  card.append(sample);
  const body=node("div","card-body");
  body.append(node("span","meta",kind==="font"?r.license:family+" · "+r.weight),
    node("p","",kind==="font"?r.use:kind==="title"?r.genre+" · "+r.effect:r.description));
  const actions=node("div","actions");
  if(kind==="font"){const src=new URL(r.source);if(src.protocol==="https:")actions.append(safeLink(src.href,"Source ↗"));actions.append(safeLink("./"+r.license_file,"License ↗"));for(const f of r.files){const a=safeLink("./"+f.path,"Font ↓");a.download=f.path.split("/").pop();actions.append(a);}}
  else{const choose=node("button","outline","Use "+kind);choose.addEventListener("click",()=>selectStyle(kind,r.id));actions.append(choose);
    const copy=node("button","outline","Copy CLI");copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(r.command);copy.textContent="Copied";}catch{copy.textContent="Copy unavailable";}});actions.append(copy);if(font)actions.append(safeLink("./"+font.license_file,"License ↗"));}
  body.append(actions);card.append(body);el("cards").append(card);
}
async function search(){
  const current=++searchSeq;
  try{const q=new URLSearchParams({q:el("query").value});if(kind)q.set("kind",kind);
    const results=hosted?searchStatic(el("query").value,kind):await json("./api/find?"+q);
    if(current!==searchSeq)return;el("cards").replaceChildren();el("result-count").textContent=results.length+(results.length===1?" result":" results");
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
  const rev=++titleRev,button=el("render");button.disabled=true;el("title-result").hidden=true;el("empty-stage").hidden=false;notice("title-status","Rendering locally…");
  try{const r=await post("/api/title",{text:el("title-text").value,style:el("title-style").value,profile:el("title-profile").value});
    const blob=await r.blob();if(rev!==titleRev)return;
    if(titleBlob)URL.revokeObjectURL(titleBlob);titleBlob=URL.createObjectURL(blob);
    el("title-image").src=titleBlob;el("title-download").href=titleBlob;updateStage();notice("title-status","Actual PNG generated. Review before using in video.");
  }catch(e){if(rev===titleRev)notice("title-status",e.message);}finally{button.disabled=false;}
}
async function caption(mode){
  const rev=++captionRev;
  for(const id of ["caption-check","caption-export"])el(id).disabled=true;el("caption-report").hidden=true;el("caption-download").hidden=true;notice("caption-status","Checking locally…");
  try{const r=await post("/api/captions",{mode,text:el("caption-text").value,style:el("caption-style").value,format:el("caption-format").value,profile:el("caption-profile").value});
    if(mode==="check"){const report=await r.json();if(rev!==captionRev)return;notice("caption-status",`${report.cueCount} cues · ${report.summary.error} errors · ${report.summary.warning} warnings`);el("caption-report").textContent=JSON.stringify(report,null,2);el("caption-report").hidden=false;}
    else{const blob=await r.blob();if(rev!==captionRev)return;if(captionBlob)URL.revokeObjectURL(captionBlob);captionBlob=URL.createObjectURL(blob);el("caption-download").href=captionBlob;el("caption-download").hidden=false;notice("caption-status","Measured ASS export ready. Check final renderer output.");}
  }catch(e){if(rev===captionRev)notice("caption-status",e.message);}finally{for(const id of ["caption-check","caption-export"])el(id).disabled=false;}
}
async function recommend(kind){
  const rev=kind==="title"?++titleRev:++captionRev;
  const id=kind==="title"?"recommend-title":"recommend-caption",button=el(id),
    resultId=kind==="title"?"recommend-title-result":"caption-report";
  button.disabled=true;el(resultId).hidden=true;
  try{
    const r=await post("/api/recommend",{kind,text:el(kind==="title"?"title-text":"caption-text").value,
      mood:el("mood").value,profile:el(kind==="title"?"title-profile":"caption-profile").value,format:el("caption-format").value});
    const j=await r.json();if(rev!==(kind==="title"?titleRev:captionRev))return;const candidate=j.results.find(x=>x.viable);
    if(candidate){const select=el(kind==="title"?"title-style":"caption-style");if(select.value!==candidate.style){if(kind==="title")resetTitle();else resetCaption();resetPack();select.value=candidate.style;updateStage();}}
    el(resultId).textContent=j.results.map(x=>`${x.viable?"✓":"×"} ${titleName(x.style)} · ${x.font} · ${x.viable?x.fontSize+"px":""} ${x.reason}`).join("\n");
    el(resultId).hidden=false;
  }catch(e){el(resultId).textContent=e.message;el(resultId).hidden=false;}finally{button.disabled=false;}
}
async function exportPack(){
  const rev=++packRev,b=el("pack");b.disabled=true;el("pack-download").hidden=true;
  if(el("title-profile").value!==el("caption-profile").value){notice("pack-status","Choose the same frame for title and caption.");b.disabled=false;return;}
  notice("pack-status","Building and verifying pack locally…");
  try{const r=await post("/api/pack",{titleText:el("title-text").value,captions:el("caption-text").value,
      titleStyle:el("title-style").value,captionStyle:el("caption-style").value,format:el("caption-format").value,profile:el("title-profile").value});
    const blob=await r.blob();if(rev!==packRev)return;if(packBlob)URL.revokeObjectURL(packBlob);packBlob=URL.createObjectURL(blob);
    el("pack-download").href=packBlob;el("pack-download").hidden=false;notice("pack-status","Verified ZIP ready. Review final video before publishing.");
  }catch(e){if(rev===packRev)notice("pack-status",e.message);}finally{b.disabled=false;}
}
(async()=>{
  try{if(hosted)catalog=await json("./catalog.json");else [catalog,{token}]=await Promise.all([json("./api/catalog"),json("./api/session")]);
    for(const [id,n] of [["font-count",catalog.fonts.length],["caption-count",catalog.caption_styles.length],["title-count",catalog.title_styles.length]])el(id).textContent=n;
    for(const [id,records] of [["title-style",catalog.title_styles],["caption-style",catalog.caption_styles]])for(const r of records){const o=node("option","",titleName(r.id)+" · "+r.font);o.value=r.id;el(id).append(o);}
    await loadFonts();await search();featureFont(0);updateStage();setupHosted();
    el("prev-font").addEventListener("click",()=>featureFont(-1));el("next-font").addEventListener("click",()=>featureFont(1));
    setTheme(window.matchMedia('(prefers-color-scheme: dark)').matches);
    showView(location.hash==="#editor"?"editor":"library");
    window.addEventListener("hashchange",()=>{showView(location.hash==="#editor"?"editor":"library");window.scrollTo({top:0,behavior:"instant"});});
    for(const b of document.querySelectorAll(".view-toggle button"))b.addEventListener("click",()=>{
      el("cards").dataset.layout=b.dataset.layout;
      for(const other of document.querySelectorAll(".view-toggle button"))other.setAttribute("aria-pressed",String(other===b));
    });
    el('theme-toggle').addEventListener('click',()=>setTheme(document.documentElement.dataset.theme!=='dark'));
    for(const b of document.querySelectorAll('.preview-options button'))b.addEventListener('click',()=>{
      el('title-image').dataset.bg=b.dataset.bg;
      for(const other of document.querySelectorAll('.preview-options button'))other.setAttribute('aria-pressed',String(other===b));
    });
    for(const id of ['title-style','title-text','title-profile'])el(id).addEventListener('input',()=>{resetTitle();resetPack();updateStage();});
    for(const id of ['caption-style','caption-format','caption-text','caption-profile'])el(id).addEventListener('input',()=>{resetCaption();resetPack();updateStage();});
    el("mood").addEventListener("input",()=>{resetTitle();resetCaption();});
    el("query").addEventListener("input",search);el("specimen").addEventListener("input",()=>{for(const sample of el("cards").querySelectorAll('.specimen'))if(sample.dataset.loaded==='true')sample.textContent=el('specimen').value;});
    el('specimen-size').addEventListener('input',()=>{const size=el('specimen-size').value;el('size-value').value=size;document.documentElement.style.setProperty('--specimen-size',size+'px');});
    for(const b of document.querySelectorAll('.editor-nav button'))b.addEventListener('click',()=>showEditor(b.dataset.mode));
    for(const b of el("tabs").querySelectorAll("button"))b.addEventListener("click",()=>{kind=b.dataset.kind;for(const other of el("tabs").querySelectorAll("button"))other.setAttribute("aria-pressed",String(other===b));search();});
    el("render").addEventListener("click",renderTitle);el("recommend-title").addEventListener("click",()=>recommend("title"));el("recommend-caption").addEventListener("click",()=>recommend("caption"));el("pack").addEventListener("click",exportPack);el("caption-check").addEventListener("click",()=>caption("check"));el("caption-export").addEventListener("click",()=>caption("export"));
  }catch(e){notice("result-count",e.message);}
})();
