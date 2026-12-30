import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cueOverlayPack,parseSubtitles} from '../dist/index.js';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function members(zip){
 const map=new Map();let at=0;
 while(zip.readUInt32LE(at)===0x04034b50){
  const size=zip.readUInt32LE(at+18),len=zip.readUInt16LE(at+26),extr=zip.readUInt16LE(at+28),name=zip.toString('utf8',at+30,at+30+len),begin=at+30+len+extr;
  assert.ok(!map.has(name));map.set(name,zip.subarray(begin,begin+size));at=begin+size;
 }
 return map;
}
function timestamp(ms){
 const seconds=Math.floor(ms/1000),secondsString=String(seconds%60).padStart(2,'0'),minutes=String(Math.floor(seconds/60)).padStart(2,'0');
 return '00:'+minutes+':'+secondsString+','+String(ms%1000).padStart(3,'0');
}
// Exhaustive integer comparison of actual frame-start instants, independent of the
// implementation's ceiling formula. Includes non-centisecond/NTSC boundaries.
test('invariant native overlay sampling at all eight rates, 100 cues, exact archive receipts and source bytes',()=>{
 const rates=[['24',24,1],['25',25,1],['30',30,1],['50',50,1],['60',60,1],['24000/1001',24000,1001],['30000/1001',30000,1001],['60000/1001',60000,1001]];
 let seed=721990,gap=1;const rnd=n=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return seed%n;};
 const sourceCues=Array.from({length:100},(_,i)=>{const start=gap,end=start+800+rnd(600);gap=end+85+rnd(97);return {start,end,text:i%3===0?'മഴ':'കേരളം'};});
 const source='\ufeff'+sourceCues.map((c,i)=>(i+1)+'\r\n'+timestamp(c.start)+' --> '+timestamp(c.end)+'\r\n'+c.text).join('\r\n\r\n')+'\r\n',durationMs=gap+2;
 const canonical=parseSubtitles(source,'source.srt').cues;
 for(const [index,[fps,n,d]] of rates.entries()){
  const profile=index%2?'1080x1920':'720x1280';
  const result=cueOverlayPack({captions:source,format:'srt',captionStyle:'classic',profile,fps,durationMs});
  const map=members(result.zip),placement=JSON.parse(map.get('placement.json')),manifest=JSON.parse(map.get('manifest.json'));
  assert.deepEqual(manifest,result.manifest);assert.equal(manifest.cueCount,100);assert.equal(manifest.uniqueArtworkCount,2);
  assert.deepEqual(map.get('source/captions.srt'),Buffer.from(source));assert.deepEqual(parseSubtitles(map.get('captions.srt').toString(),'captions.srt').cues,canonical);
  assert.deepEqual(new Set(manifest.files.map(f=>f.path)),new Set([...map.keys()].filter(k=>k!=='manifest.json')));
  for(const f of manifest.files){assert.equal(map.get(f.path).length,f.bytes);assert.equal(sha(map.get(f.path)),f.sha256);}
  const ns=BigInt(n),den=1000n*BigInt(d);
  // Enumerate frame starts strictly before footage end; no shared Math.ceil implementation.
  const starts=[];for(let f=0;BigInt(f)*den<BigInt(durationMs)*ns;f++)starts.push(BigInt(f)*den);
  assert.equal(placement.frameCount,starts.length);
  for(const [i,c] of placement.cues.entries()){
   const reference=sourceCues[i];
   const active=starts.map((t,j)=>[t,j]).filter(([t])=>t>=BigInt(reference.start)*ns&&t<BigInt(reference.end)*ns).map(([,j])=>j);
   assert.ok(active.length>0);
   assert.deepEqual([c.startMs,c.endMs],[reference.start,reference.end]);
   assert.deepEqual([c.startFrame,c.endFrameExclusive],[active[0],active.at(-1)+1],fps+' cue '+i);
   if(i>=3)assert.equal(c.file,placement.cues[i-3].file);
  }
  for(const a of placement.artworks){assert.equal(sha(map.get(a.file)),a.sha256);const png=map.get(a.file),w=png.readUInt32BE(16),h=png.readUInt32BE(20);assert.deepEqual([w,h],profile.split('x').map(Number));assert.ok(a.alpha.visiblePixels>0&&a.alpha.transparentPixels>w*h*.8);}
 }
});
