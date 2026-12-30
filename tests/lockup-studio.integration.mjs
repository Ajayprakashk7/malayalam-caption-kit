import test from 'node:test';
import assert from 'node:assert/strict';
import {startStudio,renderTitleLockup} from '../dist/index.js';
const config={title:'കടലിന്റെ കഥ',translation:'THE SEA REMEMBERS',metadata:'CHAPTER 03',theme:'heritage',layout:'center'};
test('Loopback studio returns the actual native PNG and exact receipt for both profiles',async()=>{
 const {server,origin}=await startStudio();
 try{
  const {token}=await(await fetch(origin+'/api/session')).json(),headers={'Content-Type':'application/json',Origin:origin,'X-MCK-Token':token};
  for(const [w,h] of [[720,1280],[1080,1920]]){
   const r=await fetch(origin+'/api/lockup',{method:'POST',headers,body:JSON.stringify({...config,profile:w+'x'+h})});
   assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');const direct=renderTitleLockup(config,w,h);
   assert.deepEqual(Buffer.from(await r.arrayBuffer()),direct.png);
   const header=r.headers.get('x-mck-lockup-receipt');assert.deepEqual(JSON.parse(header),direct.receipt);assert.ok(!header.includes(config.translation));
  }
  const failure=await fetch(origin+'/api/lockup',{method:'POST',headers,body:JSON.stringify({...config,profile:'720x1280',translation:'MALAYALAM 𐀀'})});assert.equal(failure.status,400);assert.equal(failure.headers.get('x-mck-lockup-receipt'),null);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
