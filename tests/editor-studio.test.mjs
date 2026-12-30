import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {startStudio} from '../dist/index.js';
const valid={title:{kind:'legacy',text:'കേരളം',style:'heritage'},captions:'1\n00:00:00,001 --> 00:00:03,999\nകേരളം',format:'srt',captionStyle:'classic',profile:'720x1280'};
test('editor-pack route is local, token protected and rejects invalid requests before native rendering',async()=>{
 const {server,origin}=await startStudio();
 try{
  const {token}=await (await fetch(origin+'/api/session')).json();
  const headers={'Content-Type':'application/json',Origin:origin,'X-MCK-Token':token};
  const send=(payload,custom=headers)=>fetch(origin+'/api/editor-pack',{method:'POST',headers:custom,body:JSON.stringify(payload)});
  assert.equal((await fetch(origin+'/api/editor-pack')).status,404);
  assert.equal((await send(valid,{'Content-Type':'application/json',Origin:origin})).status,403);
  assert.equal((await send(valid,{...headers,'X-MCK-Token':'bad'})).status,403);
  assert.equal((await send(valid,{...headers,Origin:'https://outside.invalid'})).status,403);
  assert.equal((await send(valid,{...headers,'Content-Type':'text/plain'})).status,403);
  const invalid=[
    {...valid,profile:'8k'},{...valid,format:'ass'},{...valid,format:undefined},
    {...valid,filepath:'/tmp/x'},{...valid,includeAss:'true'},{...valid,captionStyle:'unknown'},
    {...valid,captions:''},{...valid,captions:'x'.repeat(16001)},{...valid,captions:'ക'.repeat(16000)+'ക്ഷ'},
    {...valid,titleStartMs:0},{...valid,titleStartMs:null,titleEndMs:100},{...valid,titleStartMs:10,titleEndMs:10},
    {...valid,titleStartMs:-1,titleEndMs:100},{...valid,titleStartMs:1.5,titleEndMs:100},{...valid,titleStartMs:0,titleEndMs:86400001},
    {...valid,title:{kind:'legacy',text:'x'.repeat(301),style:'heritage'}},
    {...valid,title:{kind:'legacy',text:'secret marker',style:'/tmp/font'}},
    {...valid,title:{kind:'legacy',text:'കേരളം',style:'heritage',lockup:{}}},
    {...valid,title:{kind:'lockup',lockup:{title:'കേരളം',translation:'Kerala',file:'/tmp/x'}}},
    {...valid,title:{kind:'lockup',lockup:{title:'കേരളം',translation:'Kerala',theme:'unknown'}}},
    {...valid,title:{kind:'lockup',lockup:{title:'കേരളം',translation:'Kerala',layout:'upper-right'}}},
    {...valid,title:{kind:'lockup',lockup:{title:'കേരളം',translation:'Kerala',metadata:'x'.repeat(121)}}},
    {...valid,title:{kind:'lockup',lockup:{title:'കേരളം',translation:'Kerala'},text:'x'}},
    {...valid,title:{kind:'other'}},
    {...valid,captions:'1\n00:00:00,001 --> 00:00:03,999\n<b>കേരളം</b>'},
    {...valid,captions:'1\n00:00:00,001 --> 00:00:03,999\nകേരളം',includeAss:true}
  ];
  for(const payload of invalid){
   const r=await send(payload);assert.equal(r.status,400,JSON.stringify(payload).slice(0,100));
   assert.ok(!JSON.stringify(await r.json()).includes('secret marker'));
  }
  const tooBig=await fetch(origin+'/api/editor-pack',{method:'POST',headers,body:JSON.stringify({...valid,captions:'x'.repeat(140000)})});
  assert.equal(tooBig.status,400);
  const malformed=await fetch(origin+'/api/editor-pack',{method:'POST',headers,body:'{"captions":"PRIVATE-TEXT-DO-NOT-ECHO"'});
  assert.equal(malformed.status,400);assert.ok(!JSON.stringify(await malformed.json()).includes('PRIVATE-TEXT'));
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('local Studio exposes only exact checked-in synthetic sample and its manifest',async()=>{
 const {server,origin}=await startStudio();
 try{
  const manifest=await (await fetch(origin+'/editor-sample/manifest.json')).json();
  const res=await fetch(origin+'/editor-sample/editor-handoff.zip');assert.equal(res.status,200);
  assert.equal(res.headers.get('content-type'),'application/zip');assert.equal(res.headers.get('x-content-type-options'),'nosniff');
  const zip=Buffer.from(await res.arrayBuffer());
  assert.equal(zip.length,manifest.bytes);assert.equal(createHash('sha256').update(zip).digest('hex'),manifest.sha256);
  assert.equal(zip.readUInt32LE(0),0x04034b50);assert.equal(manifest.cueCount,2);assert.match(manifest.scope,/actual editor import not tested/i);
  assert.equal((await fetch(origin+'/editor-sample/unknown.zip')).status,404);
  assert.equal((await fetch(origin+'/editor-sample/../package.json')).status,404);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
