import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {recommendTypography,productionPack,frameProfile,startStudio,loadCatalog} from '../dist/index.js';
const title='കേരളത്തിന്റെ കഥ',captions='1\n00:00:00,000 --> 00:00:04,000\nകേരളത്തിന്റെ കഥകൾ\n';
const profile=frameProfile('720x1280');
test('recommendation reports verified fit and explicit mood match',()=>{
  const r=recommendTypography(title,'title','history',profile);
  assert.equal(r.results[0].style,'heritage');assert.ok(r.results[0].viable);
  assert.equal(r.results.length,loadCatalog().title_styles.length);
  assert.ok(recommendTypography(captions,'caption','editorial',profile).results[0].viable);
  assert.ok(recommendTypography('ി','title','history',profile).results.every(x=>!x.viable));
});
test('archive extracts expected real assets and manifest hashes',()=>{
  const dir=mkdtempSync(join(tmpdir(),'mck-pack-'));try{
    const r=productionPack(title,captions,'srt','heritage','classic',profile),file=join(dir,'pack.zip');
    writeFileSync(file,r.zip);
    const verified=spawnSync('python3',['-c',`import zipfile,json,hashlib,sys
z=zipfile.ZipFile(sys.argv[1])
assert z.testzip() is None
m=json.loads(z.read("manifest.json"))
assert {"title.png","captions.ass","manifest.json"}.issubset(z.namelist())
assert z.read("title.png")[:8]==b"\\x89PNG\\r\\n\\x1a\\n"
for f in m["files"]: assert hashlib.sha256(z.read(f["path"])).hexdigest()==f["sha256"]
assert any(x.endswith("OFL.txt") for x in z.namelist())
assert b"Dialogue:" in z.read("captions.ass")
`,file],{encoding:'utf8'});
    assert.equal(verified.status,0,verified.stderr);
    assert.equal(r.manifest.caption.horizontalPreflight.overflow,0);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('studio performs actual recommendations and export pack locally',async()=>{
  const {server,origin}=await startStudio();
  try{
    const {token}=await (await fetch(origin+'/api/session')).json();
    const headers={'Content-Type':'application/json','Origin':origin,'X-MCK-Token':token};
    const recommend=await fetch(origin+'/api/recommend',{method:'POST',headers,body:JSON.stringify({kind:'title',text:title,mood:'history',profile:'720x1280'})});
    assert.equal(recommend.status,200);assert.equal((await recommend.json()).results[0].style,'heritage');
    const pack=await fetch(origin+'/api/pack',{method:'POST',headers,body:JSON.stringify({titleText:title,captions,format:'srt',titleStyle:'heritage',captionStyle:'classic',profile:'720x1280'})});
    assert.equal(pack.status,200);assert.equal(pack.headers.get('content-type'),'application/zip');
    assert.equal(Buffer.from(await pack.arrayBuffer()).readUInt32LE(0),0x04034b50);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
