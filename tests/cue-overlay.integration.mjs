import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,existsSync,symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {cueOverlayPack,parseSubtitles,loadCatalog} from '../dist/index.js';
const sha=b=>createHash('sha256').update(b).digest('hex');
const src='1\n00:00:00,001 --> 00:00:03,800\nകേരളത്തിന്റെ കഥകൾ\nകാലം മറന്നിട്ടില്ല.\n\n2\n00:00:04,100 --> 00:00:08,000\nഅവൾ ഒരു കഥ പറഞ്ഞു.\n\n3\n00:00:08,250 --> 00:00:12,000\nകേരളത്തിന്റെ കഥകൾ\nകാലം മറന്നിട്ടില്ല.\n';
const base={captions:src,format:'srt',captionStyle:'classic',profile:'720x1280',fps:'24',durationMs:12000};
function entries(zip){const map=new Map();let p=0;while(zip.readUInt32LE(p)===0x04034b50){const size=zip.readUInt32LE(p+18),n=zip.readUInt16LE(p+26),e=zip.readUInt16LE(p+28),offset=p+30+n+e;const name=zip.toString('utf8',p+30,p+30+n);assert(!map.has(name));map.set(name,zip.subarray(offset,offset+size));p=offset+size;}return map;}
for(const [profile,fps] of [['720x1280','24'],['1080x1920','30000/1001']])test('native overlay pack '+profile+' '+fps+' exact cue/frame mapping and independently decoded alpha',()=>{
 const result=cueOverlayPack({...base,profile,fps}),dir=mkdtempSync(join(tmpdir(),'mck-cue-overlay-'));
 try{
  const zip=join(dir,'pack.zip');writeFileSync(zip,result.zip);const map=entries(result.zip);
  const verified=spawnSync('python3',['-c',`import zipfile,json,hashlib,sys
z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None
m=json.loads(z.read("manifest.json"))
assert {f["path"] for f in m["files"]}==set(z.namelist())-{"manifest.json"}
for f in m["files"]:
 d=z.read(f["path"]);assert len(d)==f["bytes"] and hashlib.sha256(d).hexdigest()==f["sha256"]`,zip],{encoding:'utf8'});
  assert.equal(verified.status,0,verified.stderr);const placement=JSON.parse(map.get('placement.json')),recipe=JSON.parse(map.get('style-recipe.json'));
  assert.deepEqual(parseSubtitles(map.get('captions.srt').toString(),'captions.srt').cues,parseSubtitles(src,'source.srt').cues);
  assert.equal(map.get('source/captions.srt').toString(),src);assert.equal(result.manifest.uniqueArtworkCount,2);assert.equal(placement.cues[0].file,placement.cues[2].file);assert.notEqual(placement.cues[0].file,placement.cues[1].file);
  const {numerator,denominator}=placement.frameRate;
  for(const c of placement.cues){assert.equal(c.startFrame,Math.ceil(c.startMs*numerator/(1000*denominator)));assert.equal(c.endFrameExclusive,Math.ceil(c.endMs*numerator/(1000*denominator)));}
  assert.equal(placement.frameCount,Math.ceil(base.durationMs*numerator/(1000*denominator)));
  const font=loadCatalog().fonts.find(f=>f.family===recipe.font);for(const a of font.files)assert.equal(sha(map.get(a.path)),a.sha256);assert.equal(sha(map.get(font.license_file)),font.license_sha256);
  for(const art of placement.artworks){
   const bytes=map.get(art.file);assert.equal(sha(bytes),art.sha256);const out=join(dir,art.file.split('/').at(-1));writeFileSync(out,bytes);
   const decode=spawnSync('ffmpeg',['-v','error','-i',out,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-'],{maxBuffer:10*1024*1024,timeout:20000});
   assert.equal(decode.status,0,decode.stderr.toString());const {width,height}=art.alpha;assert.equal(decode.stdout.length,width*height*4);
   let left=width,right=-1,top=height,bottom=-1,visible=0,partial=0;
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){const a=decode.stdout[(y*width+x)*4+3];if(a){visible++;if(a<255)partial++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}}
   assert.deepEqual({left,right,top,bottom},art.alpha.bounds);assert.equal(art.alpha.visiblePixels,visible);assert.ok(partial>0);
   assert(art.alpha.transparentPixels>width*height*.9);assert(left>=recipe.safe.left&&right<=recipe.safe.right&&top>=recipe.safe.top&&bottom<=recipe.safe.bottom);
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('unsupported glyphs fail and CLI does not overwrite or follow output symlinks',()=>{
 assert.throws(()=>cueOverlayPack({...base,captions:src.replace('അവൾ','𠀀')}),/Missing or substituted/);
 const dir=mkdtempSync(join(tmpdir(),'mck-cue-cli-')),cli=fileURLToPath(new URL('../dist/cli.js',import.meta.url)),input=join(dir,'source.srt'),out=join(dir,'out.zip');
 try{writeFileSync(input,src);const run=()=>spawnSync(process.execPath,[cli,'cue-overlays',input,out,'classic','720x1280','24','12000'],{encoding:'utf8',timeout:30000});
  assert.equal(run().status,0);const original=readFileSync(out);assert.equal(run().status,2);assert(original.equals(readFileSync(out)));
  rmSync(out);symlinkSync(input,out);assert.equal(run().status,2);assert.equal(readFileSync(input).toString(),src);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('plain VTT exact source and canonical editable SRT retain millisecond boundaries',()=>{
 const captions='WEBVTT\n\n00:00:00.001 --> 00:00:02.999\nകേരളം\n\n00:00:03.111 --> 00:00:05.957\nമഴ പെയ്തു.\n';
 const r=cueOverlayPack({...base,captions,format:'vtt',fps:'24000/1001',durationMs:6000}),map=entries(r.zip);
 assert.equal(map.get('source/captions.vtt').toString(),captions);
 assert.deepEqual(parseSubtitles(map.get('captions.srt').toString(),'captions.srt').cues.map(c=>[c.startMs,c.endMs,c.text]),parseSubtitles(captions,'source.vtt').cues.map(c=>[c.startMs,c.endMs,c.text]));
});
test('cue-overlays CLI archives original UTF-8 BOM and CRLF bytes without changing editable timings',()=>{
 const dir=mkdtempSync(join(tmpdir(),'mck-cue-bom-')),cli=fileURLToPath(new URL('../dist/cli.js',import.meta.url));
 try{
  for(const [format,original] of [['srt','\ufeff1\r\n00:00:00,001 --> 00:00:03,999\r\nകേരളം\r\n'],['vtt','\ufeffWEBVTT\r\n\r\n00:00:00.001 --> 00:00:03.999\r\nകേരളം\r\n']]){
   const path=join(dir,`source.${format}`),out=join(dir,`${format}.zip`),bytes=Buffer.from(original,'utf8');writeFileSync(path,bytes);
   const r=spawnSync(process.execPath,[cli,'cue-overlays',path,out,'classic','720x1280','24','4000'],{encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stderr);
   const map=entries(readFileSync(out));assert.deepEqual(map.get(`source/captions.${format}`),bytes);
   assert.deepEqual(parseSubtitles(map.get('captions.srt').toString(),'captions.srt').cues.map(c=>[c.startMs,c.endMs,c.text]),[[1,3999,'കേരളം']]);
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
});
