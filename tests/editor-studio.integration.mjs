import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {editorPack,startStudio} from '../dist/index.js';
const sha=b=>createHash('sha256').update(b).digest('hex');
const sample='1\n00:00:00,001 --> 00:00:04,007\nകേരളത്തിന്റെ കഥകൾ\n';
test('actual local editor-pack endpoint returns the same verified ZIP for legacy and bilingual title',async()=>{
 const {server,origin}=await startStudio();
 try{
  const {token}=await (await fetch(origin+'/api/session')).json();
  const headers={'Content-Type':'application/json',Origin:origin,'X-MCK-Token':token};
  const base={captions:sample,format:'srt',captionStyle:'classic',profile:'720x1280',titleStartMs:100,titleEndMs:1900};
  for(const title of [
    {kind:'legacy',text:'കേരളം',style:'heritage'},
    {kind:'lockup',lockup:{title:'കേരളം',translation:'Kerala',metadata:'HISTORY',theme:'heritage',layout:'lower-left'}}
  ]){
    const input={...base,title},expected=editorPack(input);
    const res=await fetch(origin+'/api/editor-pack',{method:'POST',headers,body:JSON.stringify(input)});
    assert.equal(res.status,200,res.status===200?'':await res.text());
    assert.equal(res.headers.get('content-type'),'application/zip');
    assert.equal(res.headers.get('content-disposition'),'attachment; filename="editor-handoff.zip"');
    assert.equal(res.headers.get('cache-control'),'no-store');
    const bytes=Buffer.from(await res.arrayBuffer());
    assert.deepEqual(bytes,expected.zip);
    const receipt=JSON.parse(res.headers.get('x-mck-editor-pack-receipt'));
    assert.equal(receipt.sha256,sha(bytes));assert.equal(res.headers.get('x-mck-sha256'),receipt.sha256);
    assert.equal(receipt.bytes,bytes.length);assert.equal(receipt.kind,'portable-editor-handoff');assert.equal(receipt.cueCount,1);
    assert.equal(receipt.profile,'720x1280');assert.match(receipt.scope,/destination import not tested/);
    assert.ok(!JSON.stringify(receipt).includes('Kerala'));assert.ok(!JSON.stringify(receipt).includes('കേരളം'));
  }
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
