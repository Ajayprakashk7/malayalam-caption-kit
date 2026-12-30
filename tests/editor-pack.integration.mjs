import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,existsSync,symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {editorPack,parseSubtitles,loadCatalog} from '../dist/index.js';
import {createHash} from 'node:crypto';

const source='\uFEFF1\r\n00:00:00,001 --> 00:00:03,999\r\nകേരളത്തിന്റെ കഥകൾ\r\nകാലം മറന്നിട്ടില്ല.\r\n\r\n2\r\n00:00:04,123 --> 00:00:08,007\r\nഅവൾ ഒരു കഥ പറഞ്ഞു.\r\n';
const opts={title:{kind:'legacy',text:'കേരളം',style:'heritage'},captions:source,format:'srt',captionStyle:'classic',profile:'720x1280',titleStartMs:100,titleEndMs:1900};
const sha=b=>createHash('sha256').update(b).digest('hex');
const cli=fileURLToPath(new URL('../dist/cli.js',import.meta.url));
const entries=zip=>{
  const map=new Map();let p=0;
  while(zip.readUInt32LE(p)===0x04034b50){
    const size=zip.readUInt32LE(p+18),nameLength=zip.readUInt16LE(p+26),extraLength=zip.readUInt16LE(p+28),offset=p+30+nameLength+extraLength;
    const name=zip.toString('utf8',p+30,p+30+nameLength);assert.ok(!map.has(name));map.set(name,zip.subarray(offset,offset+size));p=offset+size;
  }
  return map;
};
function verifyArchive(r,dir,name){
  const file=join(dir,name+'.zip');writeFileSync(file,r.zip);
  const verified=spawnSync('python3',['-c',`import zipfile,json,hashlib,sys,pathlib
z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
m=json.loads(z.read("manifest.json")); names=z.namelist()
assert len(set(names))==len(names)
assert {f["path"] for f in m["files"]}==set(names)-{"manifest.json"}
for f in m["files"]:
  p=pathlib.PurePosixPath(f["path"]); assert not p.is_absolute() and ".." not in p.parts
  data=z.read(f["path"]); assert len(data)==f["bytes"] and hashlib.sha256(data).hexdigest()==f["sha256"]
`,file],{encoding:'utf8'});
  assert.equal(verified.status,0,verified.stderr);
  const map=entries(r.zip),recipe=JSON.parse(map.get('style-recipe.json'));
  const c=loadCatalog();
  for(const f of recipe.fonts){
    const declared=c.fonts.find(x=>x.family===f.family);
    assert.equal(sha(map.get(f.licensePath)),declared.license_sha256);
    for(const a of declared.files)assert.equal(sha(map.get(a.path)),a.sha256);
  }
  const png=join(dir,name+'.png');writeFileSync(png,map.get('title.png'));
  const decoded=spawnSync('ffmpeg',['-v','error','-i',png,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-'],{maxBuffer:10*1024*1024,timeout:20000});
  assert.equal(decoded.status,0,decoded.stderr.toString());
  const proof=r.manifest.evidence.nativeTitleAlpha,{width,height}=proof;assert.equal(decoded.stdout.length,width*height*4);
  let visible=0,left=width,right=-1,top=height,bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(decoded.stdout[(y*width+x)*4+3]){
    visible++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  assert.equal(visible,proof.visiblePixels);assert.deepEqual({left,right,top,bottom},proof.bounds);
  assert.equal(proof.transparentPixels,width*height-visible);
  assert.ok(visible>0&&proof.transparentPixels>width*height*.65);
  for(const role of r.manifest.evidence.lockupReceipt?.roles??[]){let count=0;for(let y=role.alpha.top;y<=role.alpha.bottom;y++)for(let x=role.alpha.left;x<=role.alpha.right;x++)if(decoded.stdout[(y*width+x)*4+3])count++;assert.equal(count,role.visiblePixels,role.role);}
  return {map,recipe,placement:JSON.parse(map.get('placement.json'))};
}
test('portable legacy pack preserves every source cue and non-centisecond SRT timing, exact fonts, alpha and ZIP manifest',()=>{
  const dir=mkdtempSync(join(tmpdir(),'mck-editor-'));
  try{
    const r=editorPack(opts),{map,recipe,placement}=verifyArchive(r,dir,'legacy');
    const parsed=parseSubtitles(source,'source.srt');
    assert.deepEqual(parseSubtitles(map.get('captions.srt').toString(),'captions.srt').cues,parsed.cues);
    assert.equal(map.get('source/captions.srt').toString(),source);
    assert.ok(!map.has('optional/captions.ass'));
    assert.equal(placement.title.source,'caller-supplied');assert.deepEqual(placement.titleOverlapCueNumbers,[1]);
    assert.deepEqual(placement.captions.cues,parsed.cues.map(c=>({cue:c.index,startMs:c.startMs,endMs:c.endMs})));
    assert.equal(recipe.caption.nativeExactLinePreflight.overflow,0);
    assert.equal(recipe.caption.nativeExactLinePreflight.fontIntegrity,'verified-bundled');
    assert.match(recipe.scope,/not a native editor project/);
    assert.equal(r.manifest.cueCount,2);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('lockup + plain VTT exports exact editable SRT and explicitly optional ASS with real role proof',()=>{
  const dir=mkdtempSync(join(tmpdir(),'mck-editor-lockup-'));
  try{
    const vtt='WEBVTT\n\n00:00:00.000 --> 00:00:04.000\nകേരളം\n\n00:00:04.200 --> 00:00:08.000\nകേരളത്തിന്റെ കഥകൾ\n';
    const title={kind:'lockup',lockup:{title:'കേരളം',translation:'Kerala',metadata:'HISTORY',theme:'heritage',layout:'lower-left'}};
    const r=editorPack({...opts,title,captions:vtt,format:'vtt',profile:'1080x1920',includeAss:true,titleStartMs:undefined,titleEndMs:undefined});
    const {map,recipe,placement}=verifyArchive(r,dir,'lockup');
    assert.equal(placement.title.source,'suggested-default');
    assert.equal(recipe.title.lockupReceipt.roles.length,3);
    assert.ok(recipe.title.lockupReceipt.roles.every(x=>x.visiblePixels>0));
    const expected=parseSubtitles(vtt,'source.vtt').cues.map(c=>[c.startMs,c.endMs,c.text]);
    assert.deepEqual(parseSubtitles(map.get('captions.srt').toString(),'captions.srt').cues.map(c=>[c.startMs,c.endMs,c.text]),expected);
    assert.deepEqual(parseSubtitles(map.get('optional/captions.ass').toString(),'captions.ass').cues.map(c=>[c.startMs,c.endMs]),expected.map(x=>x.slice(0,2)));
    assert.ok(map.has('source/lockup.json'));assert.match(r.manifest.evidence.optionalAss.scope,/not a CapCut/);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('editor-pack CLI writes new ZIP exclusively and never overwrites source, existing output or symlink',()=>{
  const dir=mkdtempSync(join(tmpdir(),'mck-editor-cli-'));
  try{
    const title=join(dir,'title.txt'),caps=join(dir,'source.srt'),out=join(dir,'pack.zip');
    writeFileSync(title,'കേരളം');writeFileSync(caps,source);
    const run=(...args)=>spawnSync(process.execPath,[cli,'editor-pack',title,caps,out,'heritage','classic',...args],{encoding:'utf8',timeout:20000});
    assert.equal(run('--include-ass').status,2);assert.ok(!existsSync(out));
    assert.equal(run('720x1280','--title-start-ms','0','--title-end-ms','1500').status,0);
    const bytes=readFileSync(out);assert.equal(run().status,2);assert.deepEqual(readFileSync(out),bytes);
    assert.equal(readFileSync(caps,'utf8'),source);assert.equal(readFileSync(title,'utf8'),'കേരളം');
    assert.equal(run('--unknown').status,2);
    if(process.platform!=='win32'){const link=join(dir,'linked.zip'),missing=join(dir,'missing.zip');symlinkSync(missing,link);const result=spawnSync(process.execPath,[cli,'editor-pack',title,caps,link,'heritage','classic'],{encoding:'utf8',timeout:20000});assert.equal(result.status,2);assert.ok(!existsSync(missing));}
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('unmeasured or missing caption glyphs and impossible exact source width never certify a pack',()=>{
  const long='ക'.repeat(100);
  assert.throws(()=>editorPack({...opts,captions:'1\n00:00:00,000 --> 00:00:15,000\n'+long}),/do not fit/);
  assert.throws(()=>editorPack({...opts,captions:'1\n00:00:00,000 --> 00:00:04,000\nകേരളം \u{10ffff}'}),/Missing or substituted/);
});
test('literal ampersand remains measurable and round-trips exact source text and milliseconds in SRT and VTT packs',()=>{
 const text='കേരളം & കഥ';
 for(const format of ['srt','vtt']){
  const captions=format==='srt'?`1\n00:00:00,001 --> 00:00:04,007\n${text}`:`WEBVTT\n\n00:00:00.001 --> 00:00:04.007\n${text}`;
  const r=editorPack({...opts,captions,format});const map=entries(r.zip);
  assert.equal(map.get(`source/captions.${format}`).toString(),captions);
  assert.deepEqual(parseSubtitles(map.get('captions.srt').toString(),'captions.srt').cues.map(c=>[c.startMs,c.endMs,c.text]),[[1,4007,text]]);
  assert.equal(r.manifest.evidence.nativeSrtHorizontalPreflight.fallbackLines,0);
  assert.equal(r.manifest.evidence.nativeSrtHorizontalPreflight.missingGlyphs,0);
 }
});
