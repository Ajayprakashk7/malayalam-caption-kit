const el=id=>document.getElementById(id);
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const hosted=location.hostname!=="127.0.0.1"&&location.hostname!=="localhost"||document.documentElement.dataset.hosted==="true";
const diagnostics=MCKFeedback.create(({enabled,actions})=>{
  el("feedback-state").textContent=enabled?`On · ${actions} counted events · shared only if you download and send it`:"Off · no collection";
  el("feedback-download").disabled=!enabled;el("feedback-clear").disabled=!enabled;
});
el("feedback-opt-in").checked=false;
el("feedback-opt-in").addEventListener("change",e=>diagnostics.setEnabled(e.target.checked));
el("feedback-clear").addEventListener("click",()=>diagnostics.clear());
el("feedback-download").addEventListener("click",()=>{const report=diagnostics.report();if(report)downloadText("type-studio-feedback-summary.json",JSON.stringify({...report,surface:hosted?"public-gallery":"local-studio",engineVersion:"2.2.0"},null,2)+"\n");});

let catalog,token,kind="font",fontFacet="all",searchSeq=0,titleBlob,captionBlob,packBlob,titleRev=0,captionRev=0,packRev=0;
const aliases=new Map();
const spriteTitleIds=new Set(["ember","noir","heritage","electric","ink","graphic","monsoon","press","archive","brush"]);
const individualTitleIds=new Set(["kinetic","etched","risograph","lumen","rit-ala","rit-keram","rit-lasya","rit-indira","rit-thaara","rit-lekha","rit-ezhuthu","rit-kutty","rit-sundar","rit-uroob","rit-keraleeyam"]);
let filmTitleRefs=new Map();
function titleReference(id){
  if(spriteTitleIds.has(id))return {sample:"നിഴലിന്റെ ദേശങ്ങൾ",profile:"720x1280",sprite:true};
  return filmTitleRefs.get(id);
}
function setTitleArtwork(container,id){
  const ref=titleReference(id);container.hidden=!ref;
  if(!ref){container.replaceChildren();delete container.dataset.referenceKey;return;}
  if(container.dataset.referenceKey===id)return;
  container.dataset.referenceKey=id;container.dataset.title=id;
  container.classList.toggle("title-individual",!ref.sprite);
  container.setAttribute("role","img");
  container.setAttribute("aria-label",titleName(id)+" native-rendered reference: "+ref.sample+"; fixed sample, not the current text");
  container.replaceChildren();
  if(!ref.sprite){
    const image=node("img","native-title-png");image.src="./title-references/"+ref.file;image.alt="";image.loading="lazy";container.append(image);
  }
  const badge=node("span","native-reference-badge","Native sample");badge.setAttribute("aria-hidden","true");container.append(badge);
}
function updateTitleReference(id){
  setTitleArtwork(el("stage-poster"),id);
  const ref=titleReference(id);
  notice("title-reference-description",ref?
    `${titleName(id)} · native fixed sample: ${ref.sample} · ${ref.profile}. ${hosted?"Download input and render locally; this is not your text.":"Render to replace this fixed sample with your own output."}`:
    "No native reference artwork available for this treatment. "+(hosted?"Render locally.":"Render your own title."));
}
async function loadFilmTitleRefs(){
  try{
    const data=await json("./film-title-references.json");
    if(data.schema_version!==1||!Array.isArray(data.records))throw Error("Invalid title references");
    for(const r of data.records){
      if(individualTitleIds.has(r.id)&&catalog.title_styles.some(t=>t.id===r.id&&(!r.font||r.font===t.font))&&r.file==="film-title-"+r.id+".png"&&typeof r.sample==="string"&&r.profile==="720x1280"&&/^[a-f0-9]{64}$/u.test(r.sha256))filmTitleRefs.set(r.id,r);
    }
  }catch{/* Keep legacy reference sheet; never substitute an unrelated sprite. */}
  const grid=el("film-title-reference-grid");grid.replaceChildren();
  for(const [id,ref] of filmTitleRefs){
    const item=node("figure","film-title-reference");
    const link=node("a","film-title-link");link.href="./title-references/"+ref.file;link.target="_blank";link.rel="noopener";
    const art=node("div","title-thumb");setTitleArtwork(art,id);link.append(art);
    const label=node("figcaption","",titleName(id)+" · "+ref.sample);
    item.append(link,label);grid.append(item);
  }
  notice("native-reference-total",String(spriteTitleIds.size+filmTitleRefs.size));
  el("film-title-reference-grid").hidden=!filmTitleRefs.size;
}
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
    status.textContent="Gallery source: "+revision+" · "+source.fonts+" licensed native faces"+(source.relatedVariants?" ("+source.relatedVariants+" related variant)":"");
    try{
      const r=await fetch("https://api.github.com/repos/Ajayprakashk7/malayalam-caption-kit/releases/latest",{signal:AbortSignal.timeout(5000)});
      if(r.ok){const release=await r.json();if(typeof release.tag_name==="string")status.textContent+=" · latest released package "+release.tag_name.slice(0,70);}
    }catch{/* Current gallery source remains visible if GitHub is unavailable. */}
  }catch{status.textContent="Gallery source revision unavailable";}
}
function setupHosted(){
  if(!hosted)return;
  el("environment-label").textContent="Public gallery";void refreshPublicSource();
  el("host-notice").hidden=false;
  for(const id of ["native-title-actions","native-caption-actions","pack"])el(id).hidden=true;
  for(const id of ["host-title","host-caption","host-pack"])el(id).hidden=false;
  el("save-title-input").addEventListener("click",()=>{diagnostics.event("download_input");downloadText("title.txt",el("title-text").value);});
  el("save-caption-input").addEventListener("click",()=>{diagnostics.event("download_input");downloadText("captions."+el("caption-format").value,el("caption-text").value);});
  for(const [button,command] of [["copy-title-command","title-command"],["copy-caption-command","caption-command"],["copy-pack-command","pack-command"]])el(button).addEventListener("click",async()=>{
    try{await navigator.clipboard.writeText(el(command).textContent);diagnostics.event("copy_local_command");notice(button,"Copied");}catch{notice(button,"Copy unavailable");}
  });
  document.querySelectorAll('a[href="./api/catalog"]').forEach(a=>a.href="./catalog.json");
  const jsonLink=document.querySelector('a[href^="./api/find"], .ai a');if(jsonLink){jsonLink.href="./catalog.json";jsonLink.textContent="Open catalog JSON";}
  hostedCommands();
}
function titleName(s){return s.replace(/-/g," ").replace(/\b\w/g,c=>c.toUpperCase()).replace(/^Rit /,"RIT ");}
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
function routeView(){return location.hash==="#editor"?"editor":location.hash==="#compare"?"compare":location.hash==="#variation"?"variation":"library";}
let lastVisibleView=null;
function showView(view){
  if(view!==lastVisibleView){diagnostics.event("view_"+view);lastVisibleView=view;}
  el("collection-intro").hidden=view!=="library";
  el("library-view").hidden=view!=="library";
  el("editor-view").hidden=view!=="editor";
  el("compare-view").hidden=view!=="compare";
  el("variation-view").hidden=view!=="variation";
  if(view==="variation"&&!axisLabReady){axisLabReady=true;setupAxisLab();}
  for(const name of ["library","compare","variation","editor"]){
    if(name===view)el("nav-"+name).setAttribute("aria-current","page");
    else el("nav-"+name).removeAttribute("aria-current");
  }
}
let activeMode="title",featuredIndex=1;
function updateStage(){
  const title=activeMode==="title",caption=activeMode==="caption",lockup=activeMode==="lockup",handoff=activeMode==="handoff";
  el("stage-title").textContent=title?"Title preview":caption?"Caption specimen":lockup?"Bilingual composition":handoff?"Editor handoff":"Production summary";
  el("stage-meta").textContent=title?(hosted?"Rendered example":"Native PNG renderer"):caption?"Typeface preview":lockup?(hosted?"Native references only":"Native Pango / Cairo"):handoff?(hosted?"Fixed native sample":"Portable ZIP"): "Verified archive export";
  el("caption-stage").hidden=!caption;el("pack-stage").hidden=activeMode!=="pack";
  el("lockup-stage").hidden=!lockup;el("handoff-stage").hidden=!handoff;el("legacy-title-reference").hidden=lockup||handoff;el("legacy-ai-tool").hidden=lockup||handoff;
  el("empty-stage").hidden=!title||!!titleBlob;
  el("title-result").hidden=!title||!titleBlob;
  const ts=el("title-style").value,cs=el("caption-style").value;
  updateTitleReference(ts);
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
  el("featured-index").textContent="SPECIMEN / "+String(featuredIndex+1).padStart(2,"0")+" OF "+catalog.fonts.length;
  if(aliases.has(r.family)){poster.style.fontFamily=aliases.get(r.family);poster.style.fontWeight=r.weights.includes("bold")?"700":"400";poster.textContent="അക്ഷരങ്ങൾ";}
  else poster.textContent="Preview unavailable";
}
function arrangeStudioPreview(){
  const core=el("studio-preview-core"),workspace=document.querySelector(".editor-workspace"),stage=document.querySelector(".editor-stage");
  const parent=compactGallery.matches&&activeMode==="title"?workspace:stage;
  if(core.parentElement!==parent)parent.prepend(core);
}
function showEditor(mode){
  if(mode!==activeMode)diagnostics.event("mode_"+mode);
  activeMode=mode;
  if(mode==="handoff"&&!handoffReady){handoffReady=true;setupEditorHandoff();}
  if(mode==="lockup"&&!lockupReady){lockupReady=true;setupLockup();}
  for(const b of document.querySelectorAll('.editor-nav button'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  for(const m of ['title','lockup','caption','pack','handoff'])el('panel-'+m).hidden=m!==mode;updateStage();arrangeStudioPreview();
}
function selectStyle(kind,id){
  if(location.hash!=="#editor")location.hash="editor";showView("editor");showEditor(kind);
  if(kind==="title"){el("title-style").value=id;resetTitle();resetPack();updateStage();if(compactGallery.matches){el("stage-title").focus({preventScroll:true});el("stage-title").scrollIntoView({block:"start",behavior:"instant"});}else el("title-style").focus();}
  if(kind==="caption"){el("caption-style").value=id;resetCaption();resetPack();updateStage();el("caption-style").focus();}
}
async function loadFonts(){
  for(const [index,font] of catalog.fonts.entries()){
    const name="mckFont"+index;aliases.set(font.family,name);
    for(const weight of ["normal","bold"]){
      if(!font.weights.includes(weight))continue;
      const f=font.files.find(x=>x.path.toLowerCase().includes(weight==="bold"?"-bold":"-regular"))??font.files[0];
      try{const face=new FontFace(name,`url("./${f.path}")`,{weight:weight==="bold"?"700":"400"});await face.load();document.fonts.add(face);}
      catch{aliases.delete(font.family);break;}
    }
  }
}
const facetLabels=[["all","All typefaces"],["reading","Text & captions"],["heritage","Heritage"],["display","Display"],["handwriting","Handwriting"],["variable","Variable"],["related","Related variants"]];
function fontSegments(font){
  const use=String(font.use??"").toLowerCase();
  const related=typeof font.related_family==="string"&&font.related_family.length>0;
  const displayOnly=font.capabilities?.native_title_supported===false||font.capabilities?.caption_recommended===false||
    /(?:not a reading|display.only|not suitable for (?:reading|captions)|not recommended for (?:reading|captions))/.test(use);
  const roles=new Set(["all"]);
  if(related)roles.add("related");
  // Negative display-only/related qualification takes precedence over word matches.
  if(!related&&!displayOnly&&(/\b(?:body|text|reading|editorial|caption)s?\b/.test(use)||catalog.caption_styles.some(s=>s.font===font.family)))roles.add("reading");
  if(/heritage|traditional|archiv|historical|old.lipi/.test(use))roles.add("heritage");
  if(related||displayOnly||/display|headline|film|cinema|title|lettering/.test(use)||catalog.title_styles.some(s=>s.font===font.family))roles.add("display");
  if(/handwrit|handwritten|calligraph/.test(use))roles.add("handwriting");
  if(Array.isArray(font.axes)&&font.axes.length&&font.capabilities?.browser_variable_preview)roles.add("variable");
  return roles;
}
function qualificationLabel(font){
  if(font.related_family)return "Related to "+font.related_family+(font.release_status?" · "+font.release_status:"");
  if(font.capabilities?.native_title_supported===false)return "Browser/display use only";
  if(font.capabilities?.caption_recommended===false||/not a reading|display.only|not recommended for (?:reading|captions)/i.test(font.use??""))return "Display-oriented · not caption recommendation";
  return fontSegments(font).has("variable")?"Variable preview":"Bundled typeface";
}
function setupFontFacets(){
  const group=el("font-facets");group.replaceChildren();
  for(const [id,label] of facetLabels){
    const count=catalog.fonts.filter(f=>fontSegments(f).has(id)).length;if(!count&&id!=="all")continue;
    const b=node("button","facet",label+" ");b.dataset.facet=id;b.setAttribute("aria-pressed",String(id===fontFacet));b.append(node("span","facet-count",String(count)));
    b.addEventListener("click",()=>{fontFacet=id;updateFacet();search();});group.append(b);
  }
  if(catalog.browser_only_fonts?.length){
    const link=node("a","facet facet-external","Browser color ("+catalog.browser_only_fonts.length+") ↗");link.href="#variation";group.append(link);
  }
}
function updateFacet(){
  el("font-facets").hidden=kind!=="font";
  for(const b of el("font-facets").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.facet===fontFacet));
}
function addCard(match){
  const {kind,record:r}=match,family=kind==="font"?r.family:r.font;
  const font=catalog.fonts.find(f=>f.family===family);
  const card=node("article","card");card.dataset.kind=kind;const head=node("div","card-top"),label=node("h3","",kind==="font"?r.family:titleName(r.id));
  head.append(label,node("span","tag",kind==="font"?qualificationLabel(r):kind==="title"?(titleReference(r.id)?"Native reference":"Render locally"):"Caption preset"));card.append(head);
  if(kind==="title"&&titleReference(r.id)){
    const reference=node("div","title-thumb");setTitleArtwork(reference,r.id);
    card.append(reference);
  }
  const sample=node("div","specimen",el("specimen").value);sample.lang="ml";
  if(aliases.has(family)){sample.dataset.loaded="true";sample.style.fontFamily=aliases.get(family);sample.style.fontWeight=(kind==="font"?!r.weights.includes("normal"):r.weight==="bold")?"700":"400";}
  else sample.textContent="Font preview unavailable";
  card.append(sample);
  const body=node("div","card-body");
  body.append(node("span","meta",kind==="font"?(r.license_options||r.license)+" · "+r.weights.length+" selectable "+(r.weights.length===1?"weight":"weights"):family+" · "+r.weight+(kind==="title"?" · live font specimen":"")),
    node("p","",kind==="font"?r.use:kind==="title"?r.genre+" · "+r.effect:r.description));
  if(kind==="font"&&r.coverage){
    const checked=r.coverage.unknown_glyphs===0&&r.coverage.fallback_runs===0;
    body.append(node("p","coverage-note",checked?"Native bounded corpus: "+r.coverage.corpus_cases+" cases · no missing/fallback glyphs":"Native bounded corpus: "+r.coverage.unknown_glyphs+" missing · "+r.coverage.fallback_runs+" fallback runs; exact text gate needed"));
  }
  const actions=node("div","actions");
  if(kind==="font"){const compare=node("button","outline","Compare");compare.setAttribute("aria-label","Compare "+r.family);compare.addEventListener("click",()=>startCompareFromCard(r.family));actions.append(compare);const src=new URL(r.source);if(src.protocol==="https:")actions.append(safeLink(src.href,"Source ↗"));actions.append(safeLink("./"+r.license_file,"License ↗"));for(const f of r.files){const label=f.path.split("/").pop();const a=safeLink("./"+f.path,r.files.length===1?"Download font ↓":(/bold/i.test(label)?"Bold ↓":/regular/i.test(label)?"Regular ↓":label+" ↓"));a.download=label;a.setAttribute("aria-label","Download "+r.family+" "+label);actions.append(a);}}
  else{const choose=node("button","outline","Use "+kind);choose.addEventListener("click",()=>selectStyle(kind,r.id));actions.append(choose);
    const copy=node("button","outline","Copy CLI");copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(r.command);diagnostics.event("copy_local_command");copy.textContent="Copied";}catch{copy.textContent="Copy unavailable";}});actions.append(copy);if(kind==="title"&&filmTitleRefs.has(r.id))actions.append(safeLink("./title-references/"+filmTitleRefs.get(r.id).file,"Native PNG ↗"));if(font)actions.append(safeLink("./"+font.license_file,"License ↗"));}
  body.append(actions);card.append(body);el("cards").append(card);
}
// The two panels share text, profile and size. Browser previews use loaded
// packaged fonts; only the native engine may make a glyph coverage verdict.
let compareRev=0,compareBusy=false;
const compareSides=["a","b"];
const compareField=(side,field)=>el("compare-"+side+"-"+field);
const getCompareFont=side=>catalog.fonts.find(f=>f.family===compareField(side,"family").value);
const validCompareSize=()=>Number(el("compare-size").value);
const compareBudget=profile=>profile==="1080x1920"?922:612;
function compareWeights(side){
  const f=getCompareFont(side),select=compareField(side,"weight"),old=select.value;
  select.replaceChildren();
  for(const weight of f.weights){const o=node("option","",titleName(weight));o.value=weight;select.append(o);}
  select.value=f.weights.includes(old)?old:f.weights[0];
}
function compareDistinct(){
  for(const side of compareSides){
    const other=compareField(side==="a"?"b":"a","family").value;
    for(const o of compareField(side,"family").options)o.disabled=o.value===other;
  }
}
function comparePreview(){
  const text=el("compare-text").value,size=validCompareSize();
  for(const side of compareSides){
    const font=getCompareFont(side),weight=compareField(side,"weight").value;
    const preview=compareField(side,"preview"),links=compareField(side,"sources");
    if(!font)continue;
    compareField(side,"heading").textContent=font.family+" · "+titleName(weight);
    preview.textContent=aliases.has(font.family)?text:"Packaged font preview unavailable";
    preview.style.fontFamily=aliases.get(font.family)||"inherit";
    preview.style.fontWeight=weight==="bold"?"700":"400";
    preview.style.fontSize=Number.isSafeInteger(size)&&size>=8&&size<=256?size+"px":"32px";
    compareField(side,"license").textContent=(font.license_options||font.license)+" · "+font.use;
    links.replaceChildren();
    try{const source=new URL(font.source);if(source.protocol==="https:"&&!source.username&&!source.password)links.append(safeLink(source.href,"Upstream source"));}catch{}
    if(/^fonts\/licenses\/[A-Za-z0-9_-]+\.txt$/u.test(font.license_file))links.append(safeLink("./"+font.license_file,"Full license"));
  }
}
function invalidateCompare(message="Input changed. Measure the current specimen."){
  compareRev++;
  for(const side of compareSides)compareField(side,"evidence").replaceChildren(node("p","","No measurement for the current selection."));
  notice("compare-status",message);
  comparePreview();
}
function selectionInput(){
  compareDistinct();invalidateCompare();
}
function startCompareFromCard(family){
  const select=compareField("a","family"),other=compareField("b","family");
  select.value=family;
  if(other.value===family)other.value=catalog.fonts.find(f=>f.family!==family).family;
  for(const side of compareSides)compareWeights(side);
  el("compare-text").value=el("specimen").value;
  compareDistinct();invalidateCompare("Choose size and frame, then measure both typefaces.");
  if(location.hash!=="#compare")location.hash="compare";
  showView("compare");
  el("compare-text").focus();
}
function comparePayload(){
  const text=el("compare-text").value,fontSizePx=validCompareSize(),profile=el("compare-profile").value;
  if(!text.trim()||text.length>600||text.split("\n").length>12||/[\uD800-\uDFFF]|[\x00-\x09\x0b-\x1f\x7f\u2028\u2029<>]|&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/u.test(text))
    throw Error("Enter plain specimen text: up to 600 characters and 12 lines.");
  if(!Number.isSafeInteger(fontSizePx)||fontSizePx<8||fontSizePx>256)throw Error("Choose a whole-number font size from 8 to 256 px.");
  if(!["720x1280","1080x1920"].includes(profile))throw Error("Choose a supported video frame.");
  const selections=compareSides.map(side=>({family:compareField(side,"family").value,weight:compareField(side,"weight").value}));
  if(selections[0].family===selections[1].family||selections.some(s=>!catalog.fonts.some(f=>f.family===s.family&&f.weights.includes(s.weight))))throw Error("Choose two different bundled families and supported weights.");
  return {text,profile,fontSizePx,selections};
}
function compareDetails(side,method,width,budget,rows){
  const evidence=compareField(side,"evidence");
  evidence.replaceChildren(node("p","measure-method",method));
  if(width!==null){
    const meter=node("meter");meter.min=0;meter.max=budget;meter.value=Math.min(width,budget);
    meter.setAttribute("aria-label","Maximum line width relative to frame safe width");
    meter.setAttribute("aria-valuetext",width+" of "+budget+" pixels"+(width>budget?", over budget":""));
    evidence.append(meter);
  }
  const dl=node("dl");
  for(const [label,value] of rows)dl.append(node("dt","",label),node("dd","",String(value)));
  evidence.append(dl);
}
function showNativeComparison(payload,result){
  if(result.method!=="native-pango-horizontal-preflight"||result.profile!==payload.profile||result.fontSizePx!==payload.fontSizePx||
    !Array.isArray(result.results)||result.results.length!==2)throw Error("Unexpected native comparison response.");
  for(const [i,side] of compareSides.entries()){
    const row=result.results[i],selected=payload.selections[i];
    if(row.family!==selected.family||row.weight!==selected.weight)throw Error("Native result selection mismatch.");
    if(row.status!=="measured"||row.integrity!=="verified"||!row.report){
      compareDetails(side,"Native measurement unavailable",null,0,[
        ["Width","Not measured"],["Glyph coverage","Not checked"],["Horizontal fit","Not verified"],
        ["Reason",row.reason==="asset-integrity-failed"?"Font or license integrity failed":"Native helper unavailable or font not bundled"]
      ]);continue;
    }
    const report=row.report,maximum=Math.max(...report.lines.map(l=>l.widthPx)),budget=report.usableWidthPx;
    const rows=[["Max line width",maximum+" px"],["Safe width",budget+" px"],
      ["Glyph coverage",row.coverage==="supported-for-specimen"?"Supported for this text":"Not fully supported"],
      ["Missing/fallback lines",report.missingGlyphs+" / "+report.fallbackLines],
      ["Horizontal fit",row.horizontalFit?"Fits horizontally":report.overflow>0?"Does not fit horizontally":"Not verified (glyph coverage failed)"],
      ["Overflow lines",report.overflow],["Local asset integrity","Verified"]];
    compareDetails(side,"Native Pango · supplied specimen only",maximum,budget,rows);
  }
  notice("compare-status","Measured "+result.specimenLines+" nonblank line(s) at "+result.fontSizePx+" px for "+result.profile+". Review final rendered subtitles separately.");
}
function showBrowserComparison(payload){
  const canvas=document.createElement("canvas"),context=canvas.getContext("2d");
  if(!context)throw Error("Browser canvas measurement is unavailable.");
  const lines=payload.text.split("\n").filter(line=>line.trim()),budget=compareBudget(payload.profile);
  for(const [i,side] of compareSides.entries()){
    const selection=payload.selections[i],alias=aliases.get(selection.family);
    if(!alias){compareDetails(side,"Browser estimate unavailable",null,0,[["Width","Not measured"],["Glyph coverage","Not checked"],["Native fit","Run local studio"]]);continue;}
    context.font=(selection.weight==="bold"?"700":"400")+" "+payload.fontSizePx+"px "+alias;
    const widths=lines.map(line=>{
      const m=context.measureText(line);
      return Math.ceil(Math.max(m.width,m.actualBoundingBoxRight||0)+Math.max(0,m.actualBoundingBoxLeft||0));
    });
    const maximum=Math.max(...widths);
    compareDetails(side,"Browser estimate, not native verification",maximum,budget,[
      ["Estimated max width",maximum+" px"],["Safe width",budget+" px"],["Estimated horizontal width",maximum<=budget?"Within budget":"Over budget"],
      ["Glyph coverage","Not checked"],["Fallback","May occur in browser"],["Native fit","Run local studio"]
    ]);
  }
  notice("compare-status","Browser estimated "+lines.length+" nonblank line(s). Pango coverage and horizontal fit require the local studio.");
}
async function runComparison(){
  if(compareBusy)return;
  const done=diagnostics.attempt("compare");
  let payload;
  try{payload=comparePayload();}catch(e){done("error");invalidateCompare(e.message);return;}
  const revision=++compareRev,button=el("compare-run");
  compareBusy=true;button.disabled=true;
  for(const side of compareSides)compareField(side,"evidence").replaceChildren(node("p","",hosted?"Estimating width…":"Measuring locally…"));
  notice("compare-status",hosted?"Estimating in this browser…":"Measuring the same text in both bundled faces…");
  try{
    if(hosted)showBrowserComparison(payload);
    else{
      const response=await post("./api/compare",payload),result=await response.json();
      if(revision===compareRev)showNativeComparison(payload,result);
    }
    done(revision===compareRev?"success":"discarded");
  }catch(e){done("error");if(revision===compareRev){for(const side of compareSides)compareField(side,"evidence").replaceChildren(node("p","","Measurement unavailable."));notice("compare-status",e.message);}}
  finally{compareBusy=false;button.disabled=false;}
}
function setupCompare(){
  for(const side of compareSides){
    const select=compareField(side,"family");
    for(const font of catalog.fonts){const o=node("option","",font.family);o.value=font.family;select.append(o);}
    select.value=side==="a"?catalog.fonts[0].family:(catalog.fonts.find(f=>f.family==="Gayathri")||catalog.fonts[1]).family;
    compareWeights(side);
    select.addEventListener("change",()=>{compareWeights(side);selectionInput();});
    compareField(side,"weight").addEventListener("change",selectionInput);
  }
  compareDistinct();comparePreview();
  for(const id of ["compare-text","compare-size","compare-profile"])el(id).addEventListener("input",()=>invalidateCompare());
  if(hosted){notice("compare-method","Browser width estimate");notice("compare-scope","Estimates width using packaged browser fonts. Glyph coverage, fallback and native horizontal fit are not verified here. Open the local studio for native Pango evidence.");el("compare-run").textContent="Estimate both widths";}
  el("compare-run").addEventListener("click",runComparison);
}
const compactGallery=window.matchMedia("(max-width:760px)");
function syncFacetSearch({reset=false}={}){
  const hasQuery=!!el("query").value.trim(),panel=el("facet-search");
  el("facet-search-state").hidden=!hasQuery;
  if(!compactGallery.matches||hasQuery)panel.open=true;
  else if(reset)panel.open=false;
}
function setGalleryKind(value){
  if(value!==kind)diagnostics.event("filter_"+(value||"all"));
  kind=value;fontFacet="all";updateFacet();syncFacetSearch({reset:true});
  el("heritage-reading-guide").hidden=kind!=="title"&&kind!=="";
  for(const b of el("tabs").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.kind===kind));
  el("gallery-scope").textContent=kind==="title"?"Native reference artwork is fixed; live font specimens are not final rendered titles. Choose a style to create your own.":kind==="caption"?"Caption presets have native export tools; inspect actual fit and footage before publishing.":"Live browser specimen is not native fit evidence. Compare typefaces or choose a style to open it in the studio.";
  el("cards").dataset.galleryKind=kind||"all";
  el("query").placeholder=kind==="font"?"Search typefaces, e.g. Manjari":kind==="caption"?"Search caption styles, e.g. high contrast":kind==="title"?"Search titles, e.g. history":"Search fonts, genres and effects";
}
function jumpToGallery(){const heading=el("browse-title");heading.focus({preventScroll:true});heading.scrollIntoView({block:"start",behavior:"instant"});}
async function search(){
  const current=++searchSeq;
  try{const q=new URLSearchParams({q:el("query").value});if(kind)q.set("kind",kind);
    let results=hosted?searchStatic(el("query").value,kind):await json("./api/find?"+q);
    if(current!==searchSeq)return;if(kind==="font"&&fontFacet!=="all")results=results.filter(m=>fontSegments(m.record).has(fontFacet));el("cards").dataset.galleryKind=kind||"all";el("cards").replaceChildren();el("result-count").textContent=results.length+(results.length===1?" result":" results");
    if(!kind&&results.length){
      const groups=[["font","Typefaces"],["caption","Caption styles"],["title","Rendered title treatments"]];
      for(const [k,label] of groups){
        const matches=results.filter(x=>x.kind===k);if(!matches.length)continue;
        const heading=node("div","gallery-group");
        heading.setAttribute("role","heading");heading.setAttribute("aria-level","3");
        heading.append(node("span","",label),node("span","gallery-group-count",String(matches.length)));el("cards").append(heading);
        for(const match of k==="title"?[...matches.filter(m=>filmTitleRefs.has(m.record.id)),...matches.filter(m=>!filmTitleRefs.has(m.record.id))]:matches)addCard(match);
      }
    }else if(kind==="title"&&results.length){
      const ritTitles=results.filter(m=>m.record.id.startsWith("rit-")&&filmTitleRefs.has(m.record.id)),newTitles=results.filter(m=>!m.record.id.startsWith("rit-")&&filmTitleRefs.has(m.record.id)),originalTitles=results.filter(m=>!filmTitleRefs.has(m.record.id));
      for(const [label,matches] of [["RIT film-title treatments",ritTitles],["Contemporary film-title treatments",newTitles],["Original title treatments",originalTitles]]){
        if(!matches.length)continue;
        if([ritTitles,newTitles,originalTitles].filter(x=>x.length).length>1){
          const heading=node("div","gallery-group");heading.setAttribute("role","heading");heading.setAttribute("aria-level","3");
          heading.append(node("span","",label),node("span","gallery-group-count",String(matches.length)));el("cards").append(heading);
        }
        for(const match of matches)addCard(match);
      }
    }else for(const r of kind==="font"?[...results.filter(m=>!m.record.related_family),...results.filter(m=>m.record.related_family)]:results)addCard(r);
    if(!results.length)el("cards").append(node("p","","No matching fonts or styles. Try a different term."));
  }catch(e){if(current===searchSeq)notice("result-count",e.message);}
}
async function post(path,payload){
  const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json","X-MCK-Token":token},body:JSON.stringify(payload)});
  if(!response.ok){let e={error:"Operation failed"};try{e=await response.json();}catch{}throw Error(e.error);}
  return response;
}
async function renderTitle(){
  const done=diagnostics.attempt("title");
  const rev=++titleRev,button=el("render");button.disabled=true;el("title-result").hidden=true;el("empty-stage").hidden=false;notice("title-status","Rendering locally…");
  try{const r=await post("/api/title",{text:el("title-text").value,style:el("title-style").value,profile:el("title-profile").value});
    const blob=await r.blob();if(rev!==titleRev){done("discarded");return;}
    if(titleBlob)URL.revokeObjectURL(titleBlob);titleBlob=URL.createObjectURL(blob);
    el("title-image").src=titleBlob;el("title-download").href=titleBlob;updateStage();notice("title-status","Actual PNG generated. Review before using in video.");
    done("success");
  }catch(e){done("error");if(rev===titleRev)notice("title-status",e.message);}finally{button.disabled=false;}
}
async function caption(mode){
  const done=diagnostics.attempt(mode==="check"?"caption_check":"caption_export");
  const rev=++captionRev;
  for(const id of ["caption-check","caption-export"])el(id).disabled=true;el("caption-report").hidden=true;el("caption-download").hidden=true;notice("caption-status","Checking locally…");
  try{const r=await post("/api/captions",{mode,text:el("caption-text").value,style:el("caption-style").value,format:el("caption-format").value,profile:el("caption-profile").value});
    if(mode==="check"){const report=await r.json();if(rev!==captionRev){done("discarded");return;}notice("caption-status",`${report.cueCount} cues · ${report.summary.error} errors · ${report.summary.warning} warnings`);el("caption-report").textContent=JSON.stringify(report,null,2);el("caption-report").hidden=false;}
    else{const blob=await r.blob();if(rev!==captionRev){done("discarded");return;}if(captionBlob)URL.revokeObjectURL(captionBlob);captionBlob=URL.createObjectURL(blob);el("caption-download").href=captionBlob;el("caption-download").hidden=false;notice("caption-status","Measured ASS export ready. Check final renderer output.");}
    done("success");
  }catch(e){done("error");if(rev===captionRev)notice("caption-status",e.message);}finally{for(const id of ["caption-check","caption-export"])el(id).disabled=false;}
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
  const done=diagnostics.attempt("production_pack");
  const rev=++packRev,b=el("pack");b.disabled=true;el("pack-download").hidden=true;
  if(el("title-profile").value!==el("caption-profile").value){notice("pack-status","Choose the same frame for title and caption.");b.disabled=false;done("error");return;}
  notice("pack-status","Building and verifying pack locally…");
  try{const r=await post("/api/pack",{titleText:el("title-text").value,captions:el("caption-text").value,
      titleStyle:el("title-style").value,captionStyle:el("caption-style").value,format:el("caption-format").value,profile:el("title-profile").value});
    const blob=await r.blob();if(rev!==packRev){done("discarded");return;}if(packBlob)URL.revokeObjectURL(packBlob);packBlob=URL.createObjectURL(blob);
    el("pack-download").href=packBlob;el("pack-download").hidden=false;notice("pack-status","Verified ZIP ready. Review final video before publishing.");
    done("success");
  }catch(e){done("error");if(rev===packRev)notice("pack-status",e.message);}finally{b.disabled=false;}
}
(async()=>{
  try{if(hosted)catalog=await json("./catalog.json");else [catalog,{token}]=await Promise.all([json("./api/catalog"),json("./api/session")]);
    for(const [id,n] of [["font-count",catalog.fonts.filter(f=>!f.related_family).length],["browser-color-count",(catalog.browser_only_fonts??[]).length],["caption-count",catalog.caption_styles.length],["title-count",catalog.title_styles.length]])el(id).textContent=n;
    for(const [id,records] of [["title-style",catalog.title_styles],["caption-style",catalog.caption_styles]])for(const r of records){const o=node("option","",titleName(r.id)+" · "+r.font);o.value=r.id;el(id).append(o);}
    await loadFilmTitleRefs();await loadFonts();setupCompare();setupFontFacets();updateFacet();syncFacetSearch({reset:true});
    compactGallery.addEventListener("change",()=>{syncFacetSearch({reset:true});arrangeStudioPreview();});
    const related=catalog.fonts.filter(f=>f.related_family).length;el("related-count").textContent=related;el("related-label").textContent=related===1?"related variant":"related variants";el("related-inventory").hidden=!related;
    await search();featureFont(0);updateStage();arrangeStudioPreview();setupHosted();
    el("prev-font").addEventListener("click",()=>featureFont(-1));el("next-font").addEventListener("click",()=>featureFont(1));
    setTheme(window.matchMedia('(prefers-color-scheme: dark)').matches);
    showView(routeView());
    window.addEventListener("hashchange",()=>{showView(routeView());window.scrollTo({top:0,behavior:"instant"});});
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
    el("query").addEventListener("input",()=>{el("quick-query").value=el("query").value;syncFacetSearch();search();});el("specimen").addEventListener("input",()=>{for(const sample of el("cards").querySelectorAll('.specimen'))if(sample.dataset.loaded==='true')sample.textContent=el('specimen').value;});
    el('specimen-size').addEventListener('input',()=>{const size=el('specimen-size').value;el('size-value').value=size;document.documentElement.style.setProperty('--specimen-size',size+'px');});
    for(const b of document.querySelectorAll('.editor-nav button'))b.addEventListener('click',()=>showEditor(b.dataset.mode));
    for(const b of el("tabs").querySelectorAll("button"))b.addEventListener("click",()=>{setGalleryKind(b.dataset.kind);search();});
    for(const b of document.querySelectorAll(".discovery-path"))b.addEventListener("click",()=>{el("query").value="";el("quick-query").value="";setGalleryKind(b.dataset.task);search();jumpToGallery();});
    el("quick-query").disabled=false;el("quick-submit").disabled=false;
    el("quick-search").addEventListener("submit",e=>{e.preventDefault();diagnostics.event("search_submitted");el("query").value=el("quick-query").value;setGalleryKind("");search();jumpToGallery();});
    el("render").addEventListener("click",renderTitle);el("recommend-title").addEventListener("click",()=>recommend("title"));el("recommend-caption").addEventListener("click",()=>recommend("caption"));el("pack").addEventListener("click",exportPack);el("caption-check").addEventListener("click",()=>caption("check"));el("caption-export").addEventListener("click",()=>caption("export"));
  }catch(e){notice("result-count",e.message);}
})();

// The lab uses a separate FontFace alias with actual descriptor ranges. It never
// enters the native family selectors or production tool calls.
const axisLabels={wght:"Weight",wdth:"Width",slnt:"Slant",opsz:"Optical size",SOFT:"Softness"};
let axisLabReady=false,axisRecords=[],axisSelection=null,axisValues={},axisEpoch=0;
const axisFaces=new Map();
function axisSpec(record){
  return Array.isArray(record.axes)&&record.axes.every(x=>Object.hasOwn(axisLabels,x.tag)&&
    [x.min,x.default,x.max].every(Number.isFinite)&&x.min<=x.default&&x.default<=x.max)&&
    new Set(record.axes.map(x=>x.tag)).size===record.axes.length;
}
function axisCSS(values){return Object.entries(values).map(([k,v])=>`"${k}" ${v}`).join(", ");}
function axisText(values){return Object.entries(values).map(([k,v])=>k+" "+v).join(" · ");}
async function loadAxisFace(record,index){
  if(axisFaces.has(record.family))return axisFaces.get(record.family);
  const job=(async()=>{
    const file=record.files[0]?.path;
    if(!file||!(/^(fonts\/[A-Za-z0-9_-]+\.ttf|browser-fonts\/[A-Za-z0-9_-]+\.colrv1\.woff2)$/u).test(file))throw Error("Unlisted font path");
    const name="mckAxis"+index,descriptor={weight:"400",style:"normal",stretch:"normal"};
    const byTag=Object.fromEntries(record.axes.map(x=>[x.tag,x]));
    if(byTag.wght)descriptor.weight=byTag.wght.min+" "+byTag.wght.max;
    if(byTag.wdth)descriptor.stretch=byTag.wdth.min+"% "+byTag.wdth.max+"%";
    if(byTag.slnt)descriptor.style="oblique "+(-byTag.slnt.max)+"deg "+(-byTag.slnt.min)+"deg";
    const face=new FontFace(name,`url("./${file}")`,descriptor);
    await face.load();document.fonts.add(face);
    return name;
  })();
  axisFaces.set(record.family,job);
  return job;
}
function axisRender(){
  if(!axisSelection)return;
  const defaults=Object.fromEntries(axisSelection.axes.map(x=>[x.tag,x.default]));
  const text=el("axis-text").value||"മലയാളം";
  for(const [id,values] of [["axis-default",defaults],["axis-current",axisValues]]){
    const preview=el(id).querySelector("span");
    preview.textContent=text;
    preview.style.fontVariationSettings=axisCSS(values)||"normal";
  }
  notice("axis-default-settings",axisText(defaults)||"Static");
  notice("axis-current-settings",axisText(axisValues)||"Static");
  notice("axis-css","font-variation-settings: "+(axisCSS(axisValues)||"normal")+";");
}
async function selectAxis(record){
  const rev=++axisEpoch;
  axisSelection=record;axisValues=Object.fromEntries(record.axes.map(x=>[x.tag,x.default]));
  const sliders=el("axis-sliders");sliders.replaceChildren();
  el("axis-family").value=record.family;
  el("axis-reset").disabled=!record.axes.length;el("axis-copy").disabled=true;
  for(const id of ["axis-default","axis-current"]){const span=el(id).querySelector("span");span.hidden=true;span.style.fontFamily="";el(id).dataset.loaded="false";}
  const color=record.capabilities?.native_title_supported===false;
  notice("axis-family-note",color?"Browser-only COLRv1 · native title color unsupported":"Verified variable font · original axes");
  if(!record.axes.length)sliders.append(node("p","axis-static","Static typeface. This release has no adjustable axes."));
  for(const a of record.axes){
    const item=node("div","axis-slider"),label=node("label","",axisLabels[a.tag]+" ("+a.tag+")"),input=node("input"),output=node("output","",String(a.default)),bounds=node("div","axis-bounds");
    input.type="range";input.id="axis-"+a.tag;input.min=a.min;input.max=a.max;input.step=1;input.value=a.default;
    label.htmlFor=input.id;output.setAttribute("for",input.id);label.append(output);
    bounds.append(node("span","",String(a.min)),node("span","","Default "+a.default),node("span","",String(a.max)));
    input.addEventListener("input",()=>{axisValues[a.tag]=Number(input.value);output.value=input.value;axisRender();});
    item.append(label,input,bounds);sliders.append(item);
  }
  const prov=el("axis-provenance");prov.replaceChildren();
  const desc=node("div","");desc.append(node("strong","",record.family+" · "+record.version),node("p","",record.use));
  const actions=node("div","axis-links");
  const source=new URL(record.source);if(source.protocol==="https:")actions.append(safeLink(source.href,"Official source ↗"));
  actions.append(safeLink("./"+record.license_file,record.license+" license ↗"));
  const dl=safeLink("./"+record.files[0].path,"Exact font ↓");dl.download=record.files[0].path.split("/").pop();actions.append(dl);
  prov.append(desc,actions);notice("axis-status","Loading exact font…");axisRender();
  try{
    const alias=await loadAxisFace(record,axisRecords.indexOf(record));
    if(rev!==axisEpoch)return;
    for(const id of ["axis-default","axis-current"]){const span=el(id).querySelector("span");span.style.fontFamily=alias;span.hidden=false;el(id).dataset.loaded="true";}
    notice("axis-status",color?"Font loaded. Color rendering depends on COLRv1 browser support.":"Font loaded · changes apply immediately.");el("axis-copy").disabled=false;axisRender();
  }catch{if(rev===axisEpoch)notice("axis-status","Exact font unavailable. Preview is withheld, not replaced with a fallback.");}
}
function setupAxisLab(){
  axisRecords=[...catalog.fonts.filter(f=>f.axes?.length),...(catalog.browser_only_fonts??[])].filter(axisSpec);
  const family=el("axis-family");family.replaceChildren();
  for(const record of axisRecords){const choice=node("option","",record.family+(record.capabilities?.native_title_supported===false?" · browser only":""));choice.value=record.family;family.append(choice);}
  family.addEventListener("change",()=>{const record=axisRecords.find(x=>x.family===family.value);if(record)selectAxis(record);});
  el("axis-text").addEventListener("input",axisRender);
  el("axis-reset").addEventListener("click",()=>{if(!axisSelection)return;for(const a of axisSelection.axes){const input=el("axis-"+a.tag);input.value=a.default;input.dispatchEvent(new Event("input"));}});
  el("axis-copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(el("axis-css").textContent);notice("axis-status","CSS copied.");}catch{notice("axis-status","Clipboard unavailable; select and copy the CSS above.");}});
  for(const record of axisRecords.filter(x=>x.capabilities?.native_title_supported===false)){
    const card=node("article","axis-colour-card"),art=node("div","axis-colour-art"),sample=node("span","","മലയാളം");sample.lang="ml";sample.hidden=true;art.append(sample);
    const body=node("div","axis-colour-body");body.append(node("p","axis-overline","Browser only · "+(record.axes.length?"Variable":"Static")),node("h3","",record.family),node("p","",record.use));
    const button=node("button","outline","Explore typeface");button.addEventListener("click",()=>{selectAxis(record);el("axis-family").focus();});body.append(button);
    card.append(art,body);el("axis-colour-cards").append(card);
    loadAxisFace(record,axisRecords.indexOf(record)).then(alias=>{sample.style.fontFamily=alias;sample.hidden=false;art.dataset.loaded="true";}).catch(()=>{art.append(node("p","","Preview unavailable"));});
  }
  if(axisRecords.length)selectAxis(axisRecords[0]);else{family.disabled=true;el("axis-reset").disabled=true;el("axis-copy").disabled=true;notice("axis-status","No qualified variable fonts in this catalog.");}
}

// Bilingual lockup is a native composition, never a browser simulation.
let lockupReady=false,lockupRevision=0,lockupUrl=null,lockupReceipt=null,lockupRefs=null;
const lockupThemes=["monsoon","heritage","noir"];
function lockupConfig(){
  return {title:el("lockup-title").value,translation:el("lockup-translation").value,
    metadata:el("lockup-metadata").value,theme:el("lockup-theme").value,layout:el("lockup-layout").value};
}
function lockupArgs(){return {...lockupConfig(),profile:el("lockup-profile").value};}
function lockupBounds(b){return `${b.left}, ${b.top} → ${b.right}, ${b.bottom}`;}
function displayLockupReceipt(receipt,reference){
  const table=el("lockup-receipt-table");table.replaceChildren();
  const heading=node("h4","",reference?"Reference receipt":"Actual result receipt");table.append(heading);
  const grid=node("dl","lockup-role-grid");
  for(const role of receipt.roles){
    const term=node("dt","",role.role==="metadata"?"Episode metadata":titleName(role.role));
    const value=node("dd","");value.append(node("strong","",role.font+" · "+role.fontSize+" px"),node("span","","Alpha "+lockupBounds(role.alpha)));grid.append(term,value);
  }
  table.append(grid);notice("lockup-safe-bounds",`${receipt.width} × ${receipt.height} · Safe rectangle ${lockupBounds(receipt.safe)} · ${receipt.visiblePixels.toLocaleString()} visible pixels`);
  el("lockup-evidence").hidden=false;
}
function lockupReference(){
  const theme=el("lockup-theme").value,reference=lockupRefs?.find(x=>x.theme===theme);
  const image=el("lockup-image"),description=el("lockup-preview-description");
  el("lockup-downloads").hidden=true;
  notice("lockup-proof-label","Native reference · not your text");
  if(!reference||!lockupThemes.includes(theme)||reference.file!==theme+".png"){
    image.hidden=true;image.removeAttribute("src");el("lockup-evidence").hidden=true;description.textContent="Native reference artwork unavailable.";return;
  }
  image.alt="Native reference: "+reference.config.title.replaceAll("\n"," ")+" / "+reference.config.translation;
  image.src="./lockup-references/"+reference.file;image.hidden=false;
  description.textContent=`Actual ${reference.profile} native example · ${reference.config.title.replaceAll("\n"," ")} / ${reference.config.translation} · ${reference.config.layout}. It is not a rendering of your current text or layout.`;
  displayLockupReceipt(reference.receipt,true);
}
function updateLockupCommand(){notice("lockup-command","mck lockup lockup.json new-title.png "+el("lockup-profile").value);}
function invalidateLockup(){
  lockupRevision++;
  if(lockupUrl){URL.revokeObjectURL(lockupUrl);lockupUrl=null;}
  lockupReceipt=null;el("lockup-download").removeAttribute("href");el("lockup-downloads").hidden=true;
  lockupReference();updateLockupCommand();
  notice("lockup-status",hosted?"Public gallery: download input to render locally.":"Input changed. Render a new PNG for this composition.");
}
async function renderLockup(){
  if(hosted)return;
  const done=diagnostics.attempt("lockup");
  const rev=++lockupRevision,button=el("lockup-render");button.disabled=true;
  if(lockupUrl){URL.revokeObjectURL(lockupUrl);lockupUrl=null;}
  lockupReceipt=null;el("lockup-download").removeAttribute("href");lockupReference();notice("lockup-status","Rendering locally and checking actual painted pixels…");
  try{
    const response=await post("/api/lockup",lockupArgs());
    const blob=await response.blob(),receipt=JSON.parse(response.headers.get("X-MCK-Lockup-Receipt")||"null");
    if(rev!==lockupRevision){done("discarded");return;}
    if(blob.type!=="image/png"||!receipt||!Array.isArray(receipt.roles))throw Error("Invalid lockup renderer response");
    lockupReceipt=receipt;lockupUrl=URL.createObjectURL(blob);
    el("lockup-image").src=lockupUrl;el("lockup-image").alt="Actual transparent bilingual lockup rendered from your input";el("lockup-image").hidden=false;
    notice("lockup-proof-label","Actual native render");
    notice("lockup-preview-description","Generated from your current title, translation and metadata. Preview backgrounds do not alter the PNG.");
    el("lockup-download").href=lockupUrl;el("lockup-downloads").hidden=false;
    displayLockupReceipt(receipt,false);notice("lockup-status","Native PNG and measured receipt ready. Review actual video contrast before use.");
    if(window.matchMedia("(max-width:760px)").matches)jumpToLockupPreview();
    done("success");
  }catch(e){done("error");if(rev===lockupRevision)notice("lockup-status",e.message);}finally{button.disabled=false;}
}
function jumpToLockupPreview(){const label=el("lockup-proof-label");label.focus({preventScroll:true});label.scrollIntoView({block:"start",behavior:"instant"});}
function setupLockup(){
  if(hosted){
    el("lockup-native-actions").hidden=true;
    notice("lockup-handoff-note","Public gallery cannot run native Pango/Cairo. Save input JSON and run this command locally, or pass the exact arguments to the installed MCP tool. No text is sent to a server.");
    notice("lockup-status","Public gallery shows actual native reference artwork only.");
  }
  for(const id of ["lockup-title","lockup-translation","lockup-metadata","lockup-theme","lockup-layout","lockup-profile"])el(id).addEventListener("input",invalidateLockup);
  for(const b of document.querySelectorAll("[data-lockup-bg]"))b.addEventListener("click",()=>{
    el("lockup-preview").dataset.bg=b.dataset.lockupBg;
    for(const peer of document.querySelectorAll("[data-lockup-bg]"))peer.setAttribute("aria-pressed",String(peer===b));
  });
  el("lockup-config").addEventListener("click",()=>{diagnostics.event("download_input");downloadText("lockup.json",JSON.stringify(lockupConfig(),null,2)+"\n");});
  for(const [id,value] of [["lockup-copy-cli",()=>el("lockup-command").textContent],["lockup-copy-mcp",()=>JSON.stringify(lockupArgs(),null,2)]])el(id).addEventListener("click",async()=>{
    try{await navigator.clipboard.writeText(value());notice("lockup-handoff-status","Copied.");}catch{notice("lockup-handoff-status","Clipboard unavailable; select the command or download the config.");}
  });
  el("lockup-receipt-download").addEventListener("click",()=>{if(lockupReceipt)downloadText("lockup-receipt.json",JSON.stringify(lockupReceipt,null,2)+"\n");});
  el("lockup-render").addEventListener("click",renderLockup);el("lockup-preview-jump").addEventListener("click",jumpToLockupPreview);updateLockupCommand();
  json("./lockup-references/manifest.json").then(data=>{
    if(data.schema_version!==1||!Array.isArray(data.records))throw Error("Invalid references");
    lockupRefs=data.records;if(!lockupUrl)lockupReference();
  }).catch(()=>{if(!lockupUrl)notice("lockup-preview-description","Native reference artwork unavailable.");});
}

// Portable editor handoff: native asset producer, not an editor integration.
// Public mode only downloads source inputs and a fixed checksummed sample.
let handoffReady=false,handoffRev=0,handoffUrl=null,handoffSample=null;
function handoffTitle(){
  return el("handoff-title-kind").value==="lockup"?
    {kind:"lockup",lockup:{title:el("handoff-lockup-title").value,translation:el("handoff-translation").value,metadata:el("handoff-metadata").value,theme:el("handoff-theme").value,layout:el("handoff-layout").value}}:
    {kind:"legacy",text:el("handoff-title-text").value,style:el("handoff-title-style").value};
}
function handoffTiming(){
  const start=el("handoff-start").value,end=el("handoff-end").value;
  if(!start&&!end)return {};
  if(!/^\d+$/u.test(start)||!/^\d+$/u.test(end)||Number(start)>86400000||Number(end)>86400000||Number(end)<=Number(start))throw Error("Enter both integer title times in milliseconds, with end after start, or leave both blank.");
  return {titleStartMs:Number(start),titleEndMs:Number(end)};
}
function handoffArgs(){
  const captions=el("handoff-captions").value;
  if(captions.length>16000||new TextEncoder().encode(captions).length>48000)throw Error("Caption input exceeds handoff limits.");
  return {title:handoffTitle(),captions,format:el("handoff-format").value,captionStyle:el("handoff-caption-style").value,profile:el("handoff-profile").value,...handoffTiming(),includeAss:el("handoff-ass").checked};
}
function handoffTime(ms){
  const h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,s=Math.floor(ms/1000)%60,frac=ms%1000;
  return [h,m,s].map(x=>String(x).padStart(2,"0")).join(":")+"."+String(frac).padStart(3,"0");
}
function handoffCommand(){
  const a=handoffArgs(),titleFile=a.title.kind==="lockup"?"lockup.json":"title.txt",style=a.title.kind==="lockup"?"lockup":a.title.style;
  return ["mck","editor-pack",titleFile,"captions."+a.format,"new.zip",style,a.captionStyle,a.profile,
    ...(a.includeAss?["--include-ass"]:[]),...(a.titleStartMs===undefined?[]:["--title-start-ms",a.titleStartMs,"--title-end-ms",a.titleEndMs])].join(" ");
}
function handoffPlan(){
  const title=handoffTitle(),format=el("handoff-format").value;
  el("handoff-lockup-fields").hidden=title.kind!=="lockup";el("handoff-legacy-fields").hidden=title.kind!=="legacy";
  notice("handoff-plan-title",title.kind==="lockup"?"Bilingual lockup":titleName(title.style)+" title");
  notice("handoff-plan-caption","Editable SRT"+(format==="vtt"?" (from VTT)":""));
  notice("handoff-plan-ass",el("handoff-ass").checked?"Optional styled ASS requested":"ASS not included");
  notice("handoff-plan-profile",el("handoff-profile").value);
  notice("handoff-title-file",title.kind==="lockup"?"Download lockup.json":"Download title.txt");
  notice("handoff-caption-file","Download captions."+format);
  try{
    const timing=handoffTiming();
    notice("handoff-plan-timing",timing.titleStartMs===undefined?"Suggested 00:00:00.000 → 00:00:02.000":handoffTime(timing.titleStartMs)+" → "+handoffTime(timing.titleEndMs));
    notice("handoff-cli-command",handoffCommand());el("handoff-cli-copy").disabled=false;el("handoff-mcp-copy").disabled=false;
  }catch(e){notice("handoff-plan-timing","Check title times/input bounds");notice("handoff-cli-command",e.message);el("handoff-cli-copy").disabled=true;el("handoff-mcp-copy").disabled=true;}
}
function invalidateHandoff(){
  handoffRev++;
  if(handoffUrl){URL.revokeObjectURL(handoffUrl);handoffUrl=null;}
  el("handoff-download").removeAttribute("href");el("handoff-download-wrap").hidden=true;
  el("handoff-receipt").replaceChildren();notice("handoff-copy-status","");handoffPlan();
  notice("handoff-status",hosted?"Public gallery: download input to build locally.":"Inputs changed. Build a fresh ZIP to export this version.");
}
function receiptValid(r,kind){
  return r&&r.schema_version===1&&r.kind===kind&&Number.isSafeInteger(r.bytes)&&r.bytes>0&&r.bytes<=8*1024*1024&&
    typeof r.sha256==="string"&&/^[a-f0-9]{64}$/u.test(r.sha256)&&Number.isSafeInteger(r.cueCount)&&r.cueCount>=1&&r.cueCount<=100&&
    ["720x1280","1080x1920"].includes(r.profile)&&typeof r.scope==="string";
}
function receiptRows(id,r){
  const dl=el(id);dl.replaceChildren();
  for(const [label,value] of [["Frame",r.profile],["Editable cues",String(r.cueCount)],["ZIP bytes",r.bytes.toLocaleString()],["SHA-256",r.sha256],["Scope",r.scope]]){
    dl.append(node("dt","",label),node("dd",label==="SHA-256"?"handoff-digest":"",value));
  }
}
async function sha256Hex(bytes){
  if(!globalThis.crypto?.subtle)throw Error("Browser cannot verify SHA-256 in this context.");
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
}
async function verifiedHandoffBlob(response,receipt){
  const data=await response.arrayBuffer();
  if(data.byteLength!==receipt.bytes||await sha256Hex(data)!==receipt.sha256)throw Error("ZIP integrity verification failed.");
  const signature=new Uint8Array(data,0,Math.min(4,data.byteLength));
  if(signature.length!==4||signature[0]!==0x50||signature[1]!==0x4b||signature[2]!==3||signature[3]!==4)throw Error("Invalid ZIP container.");
  return new Blob([data],{type:"application/zip"});
}
function downloadHandoffBlob(blob,filename){
  const url=URL.createObjectURL(blob),a=node("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function buildHandoff(){
  if(hosted)return;
  const done=diagnostics.attempt("editor_pack");
  const rev=++handoffRev,button=el("handoff-build");button.disabled=true;
  if(handoffUrl){URL.revokeObjectURL(handoffUrl);handoffUrl=null;}
  el("handoff-download-wrap").hidden=true;el("handoff-download").removeAttribute("href");el("handoff-receipt").replaceChildren();
  notice("handoff-status","Building locally: checking text, native font fit, title and ZIP…");
  try{
    const args=handoffArgs(),response=await post("/api/editor-pack",args),receipt=JSON.parse(response.headers.get("X-MCK-Editor-Pack-Receipt")||"null");
    if(!receiptValid(receipt,"portable-editor-handoff")||receipt.profile!==args.profile||response.headers.get("Content-Type")!=="application/zip"||response.headers.get("X-MCK-SHA256")!==receipt.sha256)throw Error("Invalid editor pack receipt.");
    const blob=await verifiedHandoffBlob(response,receipt);
    if(rev!==handoffRev){done("discarded");return;}
    handoffUrl=URL.createObjectURL(blob);el("handoff-download").href=handoffUrl;receiptRows("handoff-receipt",receipt);el("handoff-download-wrap").hidden=false;
    notice("handoff-status","ZIP verified in this browser. Download it and import files manually.");
    if(window.matchMedia("(max-width:760px)").matches)el("handoff-download").focus({preventScroll:false});
    done("success");
  }catch(e){done("error");if(rev===handoffRev)notice("handoff-status",e.message);}finally{button.disabled=false;}
}
async function downloadHandoffSample(){
  if(!handoffSample)return;
  const done=diagnostics.attempt("sample_download");
  const button=el("handoff-sample-download");button.disabled=true;notice("handoff-sample-status","Checking the published sample checksum…");
  try{
    const response=await fetch("./editor-sample/editor-handoff.zip");if(!response.ok)throw Error("Sample ZIP unavailable.");
    const blob=await verifiedHandoffBlob(response,handoffSample);downloadHandoffBlob(blob,"editor-handoff-synthetic-sample.zip");notice("handoff-sample-status","Fixed synthetic example verified and downloaded.");
    done("success");
  }catch(e){done("error");notice("handoff-sample-status",e.message);}finally{button.disabled=false;}
}
function setupEditorHandoff(){
  for(const [id,records] of [["handoff-title-style",catalog.title_styles],["handoff-caption-style",catalog.caption_styles]]){
    const s=el(id);s.replaceChildren();for(const r of records){const option=node("option","",titleName(r.id)+" · "+r.font);option.value=r.id;s.append(option);}
  }
  el("handoff-title-style").value="heritage";el("handoff-caption-style").value="classic";
  if(hosted){el("handoff-native-actions").hidden=true;notice("handoff-local-note","Public gallery cannot run native validation or build your ZIP. Download the input files and use the exact local CLI or installed MCP tool. Your text stays in the browser.");notice("handoff-status","Public gallery: fixed sample available; custom bundles require the local engine.");}
  for(const id of ["handoff-title-kind","handoff-lockup-title","handoff-translation","handoff-metadata","handoff-theme","handoff-layout","handoff-title-text","handoff-title-style","handoff-start","handoff-end","handoff-format","handoff-caption-style","handoff-captions","handoff-ass","handoff-profile"])el(id).addEventListener("input",invalidateHandoff);
  el("handoff-title-file").addEventListener("click",()=>{diagnostics.event("download_input");const title=handoffTitle();downloadText(title.kind==="lockup"?"lockup.json":"title.txt",title.kind==="lockup"?JSON.stringify(title.lockup,null,2)+"\n":title.text);});
  el("handoff-caption-file").addEventListener("click",()=>{diagnostics.event("download_input");downloadText("captions."+el("handoff-format").value,el("handoff-captions").value);});
  for(const [id,value] of [["handoff-cli-copy",handoffCommand],["handoff-mcp-copy",()=>JSON.stringify({...handoffArgs(),includeArchive:true},null,2)]])el(id).addEventListener("click",async()=>{try{await navigator.clipboard.writeText(value());notice("handoff-copy-status","Copied.");}catch(e){notice("handoff-copy-status",e.message||"Clipboard unavailable.");}});
  el("handoff-build").addEventListener("click",buildHandoff);el("handoff-sample-download").addEventListener("click",downloadHandoffSample);handoffPlan();
  json("./editor-sample/manifest.json").then(r=>{
    if(!receiptValid(r,"portable-editor-handoff-sample")||r.filename!=="editor-handoff.zip")throw Error("Invalid sample receipt.");
    handoffSample=r;receiptRows("handoff-sample-receipt",r);el("handoff-sample-download").disabled=false;
  }).catch(()=>notice("handoff-sample-status","Fixed synthetic sample unavailable."));
}
