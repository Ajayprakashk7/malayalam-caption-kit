import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseTimestamp,formatSrtTime,formatVttTime,formatAssTime,assTiming,parseSubtitles,
 convert,graphemes,breakLines,startsWithOrphanSign,checkDocument,zipFiles,startStudio} from '../dist/index.js';

function rng(seed){let x=seed>>>0;return n=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x%n;};}
const random=rng(0x6d636b22);
const pad=(n,w)=>String(n).padStart(w,'0');
// Independent integer oracle, decomposed using successive divisions, not implementation's format functions.
function stamp(ms,sep){
 const frac=ms%1000;let seconds=Math.floor(ms/1000);
 const s=seconds%60;seconds=Math.floor(seconds/60);
 const m=seconds%60;const h=Math.floor(seconds/60);
 return pad(h,2)+':'+pad(m,2)+':'+pad(s,2)+sep+pad(frac,3);
}
const words=['മഴ','ക്ഷേത്രം','സ്ത്രീ','ന്\u200d','ൻ','കൗതുകം','കേരളം','വീട്','❤️','👩\u200d💻','🇮🇳','R&D'];
const cue=(s)=>'1\n00:00:00,000 --> 00:00:04,000\n'+s;
test('invariant timestamp and ASS quantization: independent integer oracle across boundaries',()=>{
 const values=[0,1,9,10,999,1000,59999,60000,3599999,3600000,359999990,359999999];
 for(let i=0;i<2000;i++)values.push(random(360000000));
 for(const t of values){
  assert.equal(formatSrtTime(t),stamp(t,','));
  assert.equal(formatVttTime(t),stamp(t,'.'));
  assert.equal(parseTimestamp(stamp(t,','),'srt'),t);
  assert.equal(parseTimestamp(stamp(t,'.'),'vtt'),t);
  if(t%10===0)assert.equal(parseTimestamp(formatAssTime(t),'ass'),t);
  if(t<359999980){
   const end=Math.min(359999990,t+1+random(100000));
   const [lo,hi]=assTiming(t,end,true);
   assert.equal(lo%10,0);assert.equal(hi%10,0);assert.ok(lo<=t&&t-lo<10&&hi>=end&&hi-end<10&&hi>lo);
   if(t%10||end%10)assert.throws(()=>assTiming(t,end,false));else assert.deepEqual(assTiming(t,end),[t,end]);
  }
 }
});
test('invariant lossless SRT/VTT: generated multilingual cues preserve exact codepoints and milliseconds',()=>{
 for(let i=0;i<180;i++){
  let end=0;const expected=[],srt=[];
  for(let j=0;j<3;j++){
   const start=end+random(150), stop=start+1500+random(3000);end=stop;
   const text=Array.from({length:2+random(5)},()=>words[random(words.length)]).join(' ');
   srt.push((j+1)+'\n'+stamp(start,',')+' --> '+stamp(stop,',')+'\n'+text);
   expected.push([start,stop,text]);
  }
  const source=srt.join('\n\n')+'\n';
  const vtt=convert(source,'vtt','fixture.srt'), back=convert(vtt,'srt','fixture.vtt');
  for(const [data,name] of [[source,'fixture.srt'],[vtt,'fixture.vtt'],[back,'fixture.srt']])
   assert.deepEqual(parseSubtitles(data,name).cues.map(c=>[c.startMs,c.endMs,c.text]),expected);
 }
});
test('invariant grapheme splitting and leading Unicode delimiter orphan detection',()=>{
 for(let i=0;i<250;i++){
  const text=Array.from({length:2+random(8)},()=>words[random(words.length)]).join(' ');
  assert.equal(graphemes(text).join(''),text);
  const result=breakLines(text,{maxGraphemesPerLine:24,maxLines:10});
  assert.equal(result.join(' '),text);
  assert.ok(result.every(l=>graphemes(l).length<=24&&!startsWithOrphanSign(l)));
 }
 // Opening punctuation and whitespace (including NBSP) cannot camouflage a detached dependent sign.
 for(const open of ['','(','[','“','‘','〈','《','「','【','«','⟨','（','[“','(\u00a0','〈\u2003']){
  for(const broken of ['ികേരളം','്കഥ','\u200dകേരളം','\u0301കേരളം']){
   const text=open+broken;assert.equal(startsWithOrphanSign(text),true,JSON.stringify(text));
   assert.ok(checkDocument(parseSubtitles(cue(text),'fixture.srt')).issues.some(x=>x.rule==='orphaned-sign'),JSON.stringify(text));
  }
  for(const valid of ['കേരളം','ക്ഷേത്രം','ന്\u200d','ൻ','സ്ത്രീ'])assert.equal(startsWithOrphanSign(open+valid),false);
 }
});
function crc32(bytes){let c=0xffffffff;for(const n of bytes){c^=n;for(let i=0;i<8;i++)c=(c&1)?((c>>>1)^0xedb88320):(c>>>1);}return (~c)>>>0;}
test('invariant ZIP local and central directory agree, deterministic bytes and CRCs, reject boundaries',()=>{
 const files=new Map(Array.from({length:32},(_,i)=>['synthetic/entry-'+i+'.bin',Buffer.from(Array.from({length:random(1000)},()=>random(256)))]));
 const z=zipFiles(files);assert.deepEqual(zipFiles(files),z);
 const end=z.length-22;assert.equal(z.readUInt32LE(end),0x06054b50);assert.equal(z.readUInt16LE(end+10),files.size);
 let c=z.readUInt32LE(end+16);assert.equal(c+z.readUInt32LE(end+12),end);
 const seen=new Set();
 for(let i=0;i<files.size;i++){
  assert.equal(z.readUInt32LE(c),0x02014b50);let n=z.readUInt16LE(c+28),o=z.readUInt32LE(c+42),name=z.toString('utf8',c+46,c+46+n);
  assert.ok(!seen.has(name)&&files.has(name));seen.add(name);
  assert.equal(z.readUInt32LE(o),0x04034b50);assert.equal(z.toString('utf8',o+30,o+30+n),name);
  const bytes=files.get(name),s=z.readUInt32LE(c+24);assert.equal(s,bytes.length);
  assert.equal(z.readUInt32LE(c+16),crc32(bytes));assert.equal(z.readUInt32LE(o+14),crc32(bytes));
  assert.deepEqual(z.subarray(o+30+n,o+30+n+s),bytes);c+=46+n;
 }
 assert.equal(c,end);
 for(const name of ['../x','/x','a/../x','a/./x','a\\x','C:/x','a//b','😀','a\0b'])assert.throws(()=>zipFiles(new Map([[name,Buffer.alloc(0)]])),/Unsafe pack path/);
 assert.throws(()=>zipFiles(new Map([['huge.bin',Buffer.alloc(7*1024*1024+1)]])),/size limit/);
 assert.throws(()=>zipFiles(new Map(Array.from({length:65},(_,i)=>['x'+i,Buffer.alloc(0)]))),/entries/);
});
test('invariant local API refuses invalid request fields and never echoes malformed input canaries',async()=>{
 const {server,origin}=await startStudio(),canary='MCK_SYNTHETIC_PRIVATE_CANARY_22';
 try{
  const {token}=await (await fetch(origin+'/api/session')).json(),headers={'Content-Type':'application/json',Origin:origin,'X-MCK-Token':token};
  const cases=[
   ['/api/title',{text:'കേരളം',profile:'720x1280',style:canary}],
   ['/api/title',{text:'കേരളം',profile:'720x1280',style:'heritage',path:canary}],
   ['/api/recommend',{kind:'title',text:'കേരളം',mood:'history',profile:'720x1280',path:canary}],
   ['/api/pack',{titleText:'കേരളം',captions:cue('മഴ'),format:'srt',titleStyle:'heritage',captionStyle:'classic',profile:'720x1280',path:canary}],
   ['/api/captions',{text:'1\n'+canary+' --> 00:00:04,000\nമഴ',style:'classic',profile:'720x1280',format:'srt',mode:'check'}],
   ['/api/captions',{text:canary,style:'classic',profile:'720x1280',format:'srt',mode:'check'}],
   ['/api/captions',{text:'WEBVTT\n\n'+canary,style:'classic',profile:'720x1280',format:'vtt',mode:'check'}],
  ];
  for(const [path,value] of cases){
   const r=await fetch(origin+path,{method:'POST',headers,body:JSON.stringify(value)}),body=await r.text();
   assert.equal(r.status,400,path);assert.ok(!body.includes(canary)&&!body.includes(token),path);assert.equal(r.headers.get('cache-control'),'no-store');
  }
  const invalid=await fetch(origin+'/api/title',{method:'POST',headers,body:'{"text":'+canary+'}'});
  assert.equal(invalid.status,400);assert.ok(!(await invalid.text()).includes(canary));
  const normal=await fetch(origin+'/api/captions',{method:'POST',headers,body:JSON.stringify({text:cue('മഴ'),style:'classic',profile:'720x1280',format:'srt',mode:'check'})});
  assert.equal(normal.status,200);assert.equal((await normal.json()).summary.error,0);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
