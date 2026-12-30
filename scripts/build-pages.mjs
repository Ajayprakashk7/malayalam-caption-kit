import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {cpSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const output=process.argv[2];
if(!output)throw Error('Usage: node scripts/build-pages.mjs <new-output-directory>');
const dest=resolve(output);
if(existsSync(dest))throw Error('Output directory must not already exist');
mkdirSync(dest,{recursive:true});
const catalog=JSON.parse(readFileSync(resolve(root,'catalog.json'),'utf8'));
const copy=(src,target=src)=>{
  const out=resolve(dest,target);
  if(!out.startsWith(dest+'/'))throw Error('Invalid destination');
  mkdirSync(dirname(out),{recursive:true});cpSync(resolve(root,src),out,{dereference:false});
};
for(const f of catalog.fonts){
  for(const asset of f.files){
    if(!/^fonts\/[A-Za-z0-9_-]+\.ttf$/u.test(asset.path))throw Error('Invalid font asset');
    const actual=createHash('sha256').update(readFileSync(resolve(root,asset.path))).digest('hex');
    if(actual!==asset.sha256)throw Error('Font integrity failed: '+asset.path);
    copy(asset.path);
  }
  if(!/^fonts\/licenses\/[A-Za-z0-9_-]+\.txt$/u.test(f.license_file))throw Error('Invalid license asset');
  copy(f.license_file);
}
// Exact approved COLRv1 assets, never copied wholesale and never in native fonts/.
const allowedColorPaths=new Set(["browser-fonts/Nupuram-Color.colrv1.woff2","browser-fonts/Nupuram-Arrows-Color.colrv1.woff2"]);
for(const f of catalog.browser_only_fonts??[]){
  if(f.capabilities.native_title_supported!==false||f.capabilities.native_color_preservation!==false)throw Error('Browser-only font marked native');
  if(!/^fonts\/licenses\/[A-Za-z0-9_-]+\.txt$/u.test(f.license_file))throw Error('Invalid browser font license asset');
  if(createHash('sha256').update(readFileSync(resolve(root,f.license_file))).digest('hex')!==f.license_sha256)throw Error('Browser font license integrity failed');
  copy(f.license_file);
  for(const asset of f.files){
    if(!allowedColorPaths.delete(asset.path))throw Error('Invalid or duplicate browser font asset');
    if(createHash('sha256').update(readFileSync(resolve(root,asset.path))).digest('hex')!==asset.sha256)throw Error('Browser font integrity failed');
    copy(asset.path);
  }
}
if(catalog.browser_only_fonts?.length)copy('browser-fonts/SHA256SUMS.txt');
for(const file of ['catalog.json','LICENSE','THIRD-PARTY.md','fonts/SHA256SUMS.txt','fonts/README.md','fonts/coverage-corpus.txt'])copy(file);
copy('mcp/tool-contract.json','mcp-tool-contract.json');
copy('studio/app.js','app.js');copy('studio/feedback.js','feedback.js');copy('studio/style.css','style.css');
copy('docs/images/cinematic-title-reference.png','preview.png');
const lockupRefs=JSON.parse(readFileSync(resolve(root,'studio/lockup-references/manifest.json'),'utf8'));
const allowedLockupRefs=new Set(['monsoon.png','heritage.png','noir.png']);
if(lockupRefs.schema_version!==1||!Array.isArray(lockupRefs.records)||lockupRefs.records.length!==allowedLockupRefs.size)throw Error('Invalid lockup reference manifest');
for(const record of lockupRefs.records){
  if(!allowedLockupRefs.delete(record.file))throw Error('Invalid lockup reference file');
  const path='studio/lockup-references/'+record.file;
  if(createHash('sha256').update(readFileSync(resolve(root,path))).digest('hex')!==record.sha256)throw Error('Lockup reference digest mismatch');
  copy(path,'lockup-references/'+record.file);
}
copy('studio/lockup-references/manifest.json','lockup-references/manifest.json');
const titleRefs=JSON.parse(readFileSync(resolve(root,'studio/film-title-references.json'),'utf8'));
const allowedTitleRefs=new Set(['film-title-kinetic.png','film-title-etched.png','film-title-risograph.png','film-title-lumen.png','film-title-rit-ala.png','film-title-rit-keram.png','film-title-rit-lasya.png','film-title-rit-indira.png','film-title-rit-thaara.png','film-title-rit-lekha.png','film-title-rit-ezhuthu.png','film-title-rit-kutty.png','film-title-rit-sundar.png','film-title-rit-uroob.png','film-title-rit-keraleeyam.png']);
if(titleRefs.schema_version!==1||!Array.isArray(titleRefs.records)||titleRefs.records.length!==allowedTitleRefs.size)throw Error('Invalid film title reference manifest');
for(const record of titleRefs.records){
  if(!allowedTitleRefs.delete(record.file)||record.file!=='film-title-'+record.id+'.png'||!catalog.title_styles.some(t=>t.id===record.id&&(!record.font||record.font===t.font)))throw Error('Invalid film title reference asset');
  const path='docs/images/'+record.file;
  if(createHash('sha256').update(readFileSync(resolve(root,path))).digest('hex')!==record.sha256)throw Error('Film title reference integrity failed');
  copy(path,'title-references/'+record.file);
}
copy('studio/film-title-references.json','film-title-references.json');
copy('docs/heritage-lettering-reference.md','heritage-lettering-reference.md');
// Publish the fixed verified synthetic example, never an arbitrary user ZIP.
const editorSample=JSON.parse(readFileSync(resolve(root,'studio/editor-sample/manifest.json'),'utf8'));
const sampleZip='studio/editor-sample/editor-handoff.zip';
const sampleData=readFileSync(resolve(root,sampleZip));
if(editorSample.schema_version!==1||editorSample.kind!=='portable-editor-handoff-sample'||editorSample.filename!=='editor-handoff.zip'||
   editorSample.bytes!==sampleData.length||editorSample.sha256!==createHash('sha256').update(sampleData).digest('hex'))throw Error('Invalid editor handoff sample');
copy(sampleZip,'editor-sample/editor-handoff.zip');
copy('studio/editor-sample/manifest.json','editor-sample/manifest.json');



const overlaySample='studio/overlay-sample/overlays.zip';
const overlayReceipt=JSON.parse(readFileSync(resolve(root,'studio/overlay-sample/manifest.json'),'utf8'));
const overlayBytes=readFileSync(resolve(root,overlaySample));
if(overlayReceipt.kind!=='portable-cue-overlay-sample'||overlayReceipt.bytes!==overlayBytes.length||
  overlayReceipt.sha256!==createHash('sha256').update(overlayBytes).digest('hex'))throw Error('Overlay sample integrity failed');
copy(overlaySample,'overlay-sample/overlays.zip');
copy('studio/overlay-sample/manifest.json','overlay-sample/manifest.json');
copy('studio/overlays.js','overlays.js');copy('studio/overlays.css','overlays.css');
writeFileSync(resolve(dest,'overlays.html'),readFileSync(resolve(root,'studio/overlays.html'),'utf8')
  .replace('<html lang="en">','<html lang="en" data-hosted="true">')
  .replace('<meta charset="utf-8">',`<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">`));
const html=readFileSync(resolve(root,'studio/index.html'),'utf8')
  .replace('<html lang="en">','<html lang="en" data-hosted="true">')
  .replaceAll('./api/catalog','./catalog.json')
  .replaceAll('./api/find?q=history&amp;kind=title','./catalog.json')
  .replace('<span id="environment-label">Offline</span>','<span id="environment-label">Public gallery</span>')
  .replace('<meta name="viewport" content="width=device-width,initial-scale=1">','<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="A free, open-source Malayalam typography collection with licensed fonts, cinematic title examples and subtitle production tools."><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\'; font-src \'self\'; img-src \'self\' blob:; connect-src \'self\' https://api.github.com; object-src \'none\'; base-uri \'none\'; form-action \'none\'">');
writeFileSync(resolve(dest,'index.html'),html);
writeFileSync(resolve(dest,'.nojekyll'),'');
const revision=spawnSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8',timeout:3000});
const sha=revision.status===0&&/^[a-f0-9]{40}\s*$/u.test(revision.stdout)?revision.stdout.trim():null;
writeFileSync(resolve(dest,'site-source.json'),JSON.stringify({schema_version:1,project:'malayalam-caption-kit',sourceCommit:sha,builtAt:new Date().toISOString(),catalogVersion:catalog.schema_version,fonts:catalog.fonts.length,relatedVariants:catalog.fonts.filter(f=>f.related_family).length},null,2)+'\n');
console.log('Static Pages build:',dest);
