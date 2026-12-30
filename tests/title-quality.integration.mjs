import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {loadCatalog} from '../dist/index.js';

test('actual glyph-face contrast floor on intended synthetic background; no universal quality claim',{timeout:200_000},()=>{
  const tmp=mkdtempSync(join(tmpdir(),'mck-title-quality-test-'));
  try{
    const audit=fileURLToPath(new URL('../scripts/audit-title-quality.py',import.meta.url));
    const output=join(tmp,'audit');
    // The full repeatable audit covers both profiles and all 25 styles. CI
    // keeps this targeted set short while exercising every revised effect class.
    const styles=['ember','electric','monsoon','brush','press','kinetic','risograph','rit-ala','rit-lasya','rit-indira','rit-lekha','rit-kutty','rit-uroob','lumen'];
    const r=spawnSync('python3',[audit,output,'--profile','720','--enforce',...styles.flatMap(s=>['--style',s])],{encoding:'utf8',timeout:190_000,maxBuffer:2*1024*1024});
    assert.equal(r.status,0,r.stderr||r.stdout);
    const data=JSON.parse(readFileSync(join(output,'report.json'),'utf8'));
    assert.equal(data.records.length,styles.length);
    for(const record of data.records){
      assert.equal(record.profile,'720x1280');assert.ok(record.facePixels>1000);
      assert.match(record.maskSha256,/^[a-f0-9]{64}$/);assert.match(record.pngSha256,/^[a-f0-9]{64}$/);
      assert.equal(record.contrast.length,4);
      const i=['press','rit-lekha'].includes(record.style)?1:0;
      assert.ok(record.contrast[i].p10>=3,record.style);assert.ok(record.contrast[i].fractionBelow3<=.10,record.style);
      if(['press','rit-lekha'].includes(record.style)){assert.ok(record.contrast[1].median>5);assert.ok(record.contrast[0].fractionBelow3>.90);}
      if(['risograph','rit-indira'].includes(record.style))assert.equal(record.contrast[0].reference,'printed paper panel');
      const row=loadCatalog().title_styles.find(x=>x.id===record.style);assert.ok(row.background_guidance.includes('footage'));
    }
  }finally{rmSync(tmp,{recursive:true,force:true});}
});
