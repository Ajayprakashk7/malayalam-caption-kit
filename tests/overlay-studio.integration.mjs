import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cueOverlayPack,startStudio} from '../dist/index.js';
const sha=b=>createHash('sha256').update(b).digest('hex');
const input={captions:'1\n00:00:00,001 --> 00:00:03,800\nകേരളം\n',format:'srt',captionStyle:'classic',profile:'720x1280',fps:'30000/1001',durationMs:4000};
test('local overlay endpoint matches native archive, rejects untrusted origin/token, invalid timing and unknown fields',async()=>{
 const {server,origin}=await startStudio();
 try{
  const {token}=await (await fetch(origin+'/api/session')).json();
  const headers={'Content-Type':'application/json',Origin:origin,'X-MCK-Token':token};
  const post=(value,h=headers)=>fetch(origin+'/api/cue-overlays',{method:'POST',headers:h,body:JSON.stringify(value)});
  for(const bad of [{...headers,'X-MCK-Token':'wrong'},{...headers,Origin:'https://other.invalid'}])assert.equal((await post(input,bad)).status,403);
  for(const bad of [{...input,durationMs:10},{...input,fps:'29.97'},{...input,path:'x'}])assert.equal((await post(bad)).status,400);
  const res=await post(input);assert.equal(res.status,200,await res.clone().text().then(t=>res.ok?'':t));
  const bytes=Buffer.from(await res.arrayBuffer()),receipt=JSON.parse(res.headers.get('x-mck-overlay-receipt'));
  assert.deepEqual(bytes,cueOverlayPack(input).zip);assert.equal(receipt.sha256,sha(bytes));assert.equal(receipt.bytes,bytes.length);
  assert.equal(res.headers.get('cache-control'),'no-store');assert.equal(res.headers.get('x-mck-sha256'),receipt.sha256);assert(!JSON.stringify(receipt).includes('കേരളം'));
  const sample=await (await fetch(origin+'/overlay-sample/manifest.json')).json();
  assert.equal(sample.sha256,sha(Buffer.from(await (await fetch(origin+'/overlay-sample/overlays.zip')).arrayBuffer())));
  assert.equal((await fetch(origin+'/overlays.html')).status,200);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
