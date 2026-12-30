import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadCatalog,searchCatalog,startStudio,zipFiles} from '../dist/index.js';
const catalog=loadCatalog();
test('one catalog supports kind and query filters',()=>{
  assert.equal(searchCatalog().length,catalog.fonts.length+catalog.caption_styles.length+catalog.title_styles.length);
  const r=searchCatalog(' HISTORY ','title');
  assert.equal(r[0].record.id,'heritage');
  assert.ok(r.every(x=>x.kind==='title'));
  assert.throws(()=>searchCatalog('','invalid'));
});
test('studio serves catalog, search, font bytes; refuses remote or unauthorised requests',async()=>{
  const {server,origin}=await startStudio();
  try{
    const home=await fetch(origin);assert.equal(home.status,200);
    const html=await home.text();assert.match(html,/Malayalam Typography Library/);
    for(const id of ['theme-toggle','specimen-size','panel-title','panel-caption','panel-pack','title-image','render','caption-check','pack','compare-view','compare-run','compare-a-family','compare-b-family','compare-profile','compare-text'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))??[]).length,1);
    const sheet=await fetch(origin+'/preview.png');assert.equal(sheet.status,200);assert.equal(sheet.headers.get('content-type'),'image/png');
    assert.ok((await sheet.arrayBuffer()).byteLength>1000);
    assert.match(await (await fetch(origin+'/style.css')).text(),/prefers-reduced-motion/);
    const data=await (await fetch(origin+'/api/catalog')).json();
    assert.equal(data.fonts.length,catalog.fonts.length);
    const records=await (await fetch(origin+'/api/find?q=history&kind=title')).json();
    assert.equal(records[0].record.id,'heritage');
    const f=data.fonts[0].files[0];const b=Buffer.from(await (await fetch(origin+'/'+f.path)).arrayBuffer());
    assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);
    assert.equal((await fetch(origin+'/../../package.json')).status,404);
    assert.equal((await fetch(origin+'/api/title',{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://example.invalid'},body:'{}'})).status,403);
    assert.equal((await fetch(origin+'/api/title',{method:'POST',headers:{'Content-Type':'application/json','Origin':origin},body:'{}'})).status,403);
    const {token}=await (await fetch(origin+'/api/session')).json();
    const headers={'Content-Type':'application/json','Origin':origin,'X-MCK-Token':token};
    const qc=await fetch(origin+'/api/captions',{method:'POST',headers,body:JSON.stringify({text:'1\n00:00:00,000 --> 00:00:04,000\nകേരളം',style:'classic',profile:'720x1280',format:'srt',mode:'check'})});
    assert.equal(qc.status,200);
    assert.equal((await qc.json()).summary.error,0);
    const bad=await fetch(origin+'/api/find?kind=invalid');
    assert.equal(bad.status,400);
    const oversized=await fetch(origin+'/api/title',{method:'POST',headers,body:JSON.stringify({text:'x'.repeat(140000)})});
    assert.equal(oversized.status,400);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('ZIP pack refuses traversal and has standard ZIP signatures',()=>{
  assert.throws(()=>zipFiles(new Map([['../evil',Buffer.from('a')]])));
  const z=zipFiles(new Map([['demo.txt',Buffer.from('hello')]]));
  assert.equal(z.readUInt32LE(0),0x04034b50);
  assert.equal(z.readUInt32LE(z.length-22),0x06054b50);
});
test('specimen compare endpoint requires a local token, exact distinct bundled families and bounded input',async()=>{
  const {server,origin}=await startStudio();
  try{
    const {token}=await (await fetch(origin+'/api/session')).json();
    const headers={'Content-Type':'application/json','Origin':origin,'X-MCK-Token':token};
    const send=(payload,custom=headers)=>fetch(origin+'/api/compare',{method:'POST',headers:custom,body:JSON.stringify(payload)});
    const valid={text:'മലയാളം\nകേരളത്തിന്റെ കഥകൾ',profile:'720x1280',fontSizePx:32,selections:[{family:'Gayathri',weight:'bold'},{family:'Meera',weight:'normal'}]};
    assert.equal((await send(valid,{'Content-Type':'application/json',Origin:origin})).status,403);
    assert.equal((await send(valid,{...headers,Origin:'https://example.invalid'})).status,403);
    assert.equal((await fetch(origin+'/api/compare')).status,404);
    const invalid=[
      {...valid,text:''},{...valid,text:'x'.repeat(601)},{...valid,text:'x\n'.repeat(12)+'x'},{...valid,text:'<i>x</i>'},
      {...valid,fontSizePx:0},{...valid,fontSizePx:257},{...valid,fontSizePx:12.5},{...valid,fontSizePx:'32'},
      {...valid,profile:'8k'},{...valid,filepath:'/tmp/x'},
      {...valid,selections:[]},{...valid,selections:[valid.selections[0]]},
      {...valid,selections:[...valid.selections,valid.selections[1]]},
      {...valid,selections:[valid.selections[0],valid.selections[0]]},
      {...valid,selections:[{family:'gayathri',weight:'bold'},valid.selections[1]]},
      {...valid,selections:[{family:'/Users/private.ttf',weight:'normal'},valid.selections[1]]},
      {...valid,selections:[{family:'Gayathri',weight:'normal',path:'/tmp/x'},valid.selections[1]]},
      {...valid,selections:[valid.selections[0],{family:'Meera',weight:'bold'}]}
    ];
    for(const payload of invalid)assert.equal((await send(payload)).status,400,JSON.stringify(payload).slice(0,100));
    const response=await send(valid);assert.equal(response.status,200);
    const j=await response.json();assert.equal(j.method,'native-pango-horizontal-preflight');
    assert.equal(j.profile,'720x1280');assert.equal(j.fontSizePx,32);assert.equal(j.specimenLines,2);
    assert.deepEqual(j.results.map(r=>[r.family,r.weight]),[['Gayathri','bold'],['Meera','normal']]);
    for(const row of j.results)if(row.status==='unavailable'){
      assert.equal(row.horizontalFit,null);assert.equal(row.report,null);assert.equal(row.coverage,'unmeasured');
    }
    assert.ok(!JSON.stringify(j).includes(valid.text),'measurement response must not expose the supplied text');
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
