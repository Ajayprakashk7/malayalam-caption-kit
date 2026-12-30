// Developer-only test-of-tests. No source edits, external service or user files.
// Run npm run build && npm run build:shape, then node scripts/verify-invariant-mutants.mjs --native.
import {cpSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url));
const fixture=mkdtempSync(join(tmpdir(),'mck-invariant-mutants-'));
const native=process.argv.includes('--native');
const core='tests/invariants.test.mjs',integration='tests/invariants-native.integration.mjs';
const list=[
 ['timestamp precision','dist/time.js','pad(milli, 3)','pad(milli, 2)',core,'invariant timestamp'],
 ['orphan gate bypass','dist/grapheme.js','return ORPHAN_START.test(first) || COMBINING_START.test(first);','return false;',core,'invariant grapheme'],
 ['corrupt archive checksum','dist/production.js','crc = crc32(data);','crc = 0;',core,'invariant ZIP'],
 ['raw error echo','dist/title.js','new Error("Unknown title style")','new Error("Unknown title style: "+style)',core,'invariant local API'],
 ...(native?[['frame boundary floor','dist/cue-overlay.js','Math.ceil(ms * numerator','Math.floor(ms * numerator',integration,'invariant native overlay']]:[])
];
function run(file,pattern){
 const r=spawnSync(process.execPath,['--test','--test-name-pattern',pattern,file],{cwd:fixture,encoding:'utf8',timeout:120_000,maxBuffer:1024*1024});
 assert.equal(r.error,undefined);return r;
}
try{
 for(const p of ['dist','tests','fonts','catalog.json','studio','browser-fonts','docs','LICENSE','THIRD-PARTY.md','package.json','mcp/tool-contract.json'])cpSync(join(root,p),join(fixture,p),{recursive:true});
 if(native){assert.ok(existsSync(join(root,'native/bin/mck-pango-cue-overlay')),'Build the native helpers first');cpSync(join(root,'native/bin'),join(fixture,'native/bin'),{recursive:true});}
 for(const [label,path,from,to,file,pattern] of list){
  const baseline=run(file,pattern);assert.equal(baseline.status,0,baseline.stdout+baseline.stderr);
  const full=join(fixture,path),original=readFileSync(full,'utf8');
  assert.ok(original.includes(from),'Mutation target changed: '+label);
  try{
   writeFileSync(full,original.replace(from,to));
   const mutated=run(file,pattern);
   assert.equal(mutated.status,1,label+' was not detected: '+mutated.stdout+mutated.stderr);
   assert.match(mutated.stdout,/fail 1\b/,label+' did not fail its selected invariant');
   assert.match(mutated.stdout,new RegExp(pattern),label);
   console.log('Detected controlled mutant:',label);
  }finally{writeFileSync(full,original);}
 }
 console.log(list.length+' controlled regressions detected; all selected unmutated baselines passed.');
}finally{rmSync(fixture,{recursive:true,force:true});}
