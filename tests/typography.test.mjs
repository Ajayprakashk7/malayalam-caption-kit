import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {generateAss,parseSubtitles,typographyNames,typographyStyle,typographyProfile,VERTICAL_720,bundledFontsDirectory} from '../dist/index.js';
const root=fileURLToPath(new URL('..',import.meta.url));
const doc=parseSubtitles('1\n00:00:00,000 --> 00:00:05,000\nകേരളത്തിന്റെ കഥകൾ\nകാലം മറന്നിട്ടില്ല.\n','sample.srt');
test('eight presets use genuine distinct families and preserve cue content and time',()=>{
  assert.equal(typographyNames().length,8);
  assert.equal(new Set(typographyNames().map(n=>typographyStyle(n).font)).size,7);
  for(const name of typographyNames()){
    const s=typographyStyle(name);
    const p=typographyProfile(name,VERTICAL_720);
    const output=parseSubtitles(generateAss(doc,{profile:VERTICAL_720,typography:name}),'out.ass');
    const fields=output.styles[0].fields;
    assert.equal(fields.Fontname,s.font);
    assert.equal(Number(fields.Fontsize),p.fontSize);
    assert.equal(fields.Bold,s.weight==='bold'?'-1':'0');
    assert.equal(fields.PrimaryColour,s.primary);
    assert.equal(output.cues[0].startMs,doc.cues[0].startMs);
    assert.equal(output.cues[0].endMs,doc.cues[0].endMs);
    assert.equal(output.cues[0].text.replace(/\s+/g,' '),doc.cues[0].text.replace(/\s+/g,' '));
  }
});
test('invalid preset and weight are refused; old defaults are preserved',()=>{
  assert.throws(()=>typographyStyle('__proto__'));
  assert.throws(()=>generateAss(doc,{weight:'not-a-weight'}));
  const old=generateAss(doc,{profile:VERTICAL_720});
  assert.match(old,/Style: Default,Noto Sans Malayalam,32,/);
  assert.equal(typographyProfile('classic',VERTICAL_720).outline,4);
});
test('bundled OFL fonts and license texts match upstream manifest',()=>{
  const dir=bundledFontsDirectory();
  assert.match(dir,/fonts[/\\]$/);
  const rows=readFileSync(join(dir,'SHA256SUMS.txt'),'utf8').trim().split('\n');
  const catalog=JSON.parse(readFileSync(join(root,'catalog.json'),'utf8'));
  const paths=new Set(catalog.fonts.flatMap(f=>[...f.files.map(a=>a.path),f.license_file]));
  assert.equal(rows.length,paths.size);
  for(const line of rows){
    const [_,hash,path]=line.match(/^([a-f0-9]{64})  (fonts\/[^\r\n]+)$/);
    assert.ok(paths.delete(path),'manifest entry must appear exactly once and belong to catalog: '+path);
    assert.equal(createHash('sha256').update(readFileSync(join(root,path))).digest('hex'),hash);
  }
  assert.equal(paths.size,0);
  for(const f of new Set(catalog.fonts.map(x=>x.license_file)))assert.match(readFileSync(join(root,f),'utf8'),/SIL Open Font License/i);
});
test('AI catalog includes every shipped style; fonts and SHA-256 are consistent',async()=>{
  const {TITLE_STYLES,BUNDLED_FONTS}=await import('../dist/index.js');
  const catalog=JSON.parse(readFileSync(join(root,'catalog.json'),'utf8'));
  assert.equal(catalog.schema_version,1);
  assert.deepEqual(new Set(catalog.fonts.map(f=>f.family)),new Set(BUNDLED_FONTS));
  assert.deepEqual(new Set(catalog.caption_styles.map(s=>s.id)),new Set(typographyNames()));
  assert.deepEqual(new Set(catalog.title_styles.map(s=>s.id)),new Set(Object.keys(TITLE_STYLES)));
  for(const f of catalog.fonts){
    assert.equal(f.license,'OFL-1.1');
    assert.ok(readFileSync(join(root,f.license_file)).length>0);
    for(const asset of f.files)assert.equal(createHash('sha256').update(readFileSync(join(root,asset.path))).digest('hex'),asset.sha256);
  }
  for(const s of catalog.title_styles)assert.equal(s.font,TITLE_STYLES[s.id].font);
});

test('official SMC expansion retains exact upstream font identities, weights and licenses',()=>{
  const catalog=JSON.parse(readFileSync(join(root,'catalog.json'),'utf8'));
  const corpus=readFileSync(join(root,'fonts/coverage-corpus.txt'));
  const sha=data=>createHash('sha256').update(data).digest('hex');
  const families=['Gayathri','Meera','AnjaliOldLipi','Karumbi'];
  for(const family of families){
    const f=catalog.fonts.find(x=>x.family===family);
    assert.ok(f,family);
    assert.match(f.source,/^https:\/\/smc\.org\.in\/fonts\//);
    assert.equal(sha(readFileSync(join(root,f.license_file))),f.license_sha256);
    assert.equal(f.coverage.corpus_sha256,sha(corpus));
    assert.equal(f.coverage.corpus_cases,corpus.toString('utf8').trimEnd().split('\n').length);
    assert.match(f.coverage.scope,/bounded/);
    for(const asset of f.files){
      assert.match(asset.upstream_url,/^https:\/\/smc\.org\.in\/downloads\/fonts\//);
      const b=readFileSync(join(root,asset.path));
      assert.equal(sha(b),asset.sha256);
      const tables=new Map();
      for(let i=0;i<b.readUInt16BE(4);i++){
        const o=12+16*i;tables.set(b.toString('ascii',o,o+4),b.readUInt32BE(o+8));
      }
      assert.ok(tables.has('GSUB'),'Shaping layout table required');
      const weight=asset.path.endsWith('-Bold.ttf')?700:400;
      assert.equal(b.readUInt16BE(tables.get('OS/2')+4),weight);
      const n=tables.get('name'), count=b.readUInt16BE(n+2),start=n+b.readUInt16BE(n+4);
      const names=new Map();
      for(let i=0;i<count;i++){
        const at=n+6+12*i;
        if(b.readUInt16BE(at)!==3)continue;
        const id=b.readUInt16BE(at+6),length=b.readUInt16BE(at+8),offset=start+b.readUInt16BE(at+10);
        names.set(id,Buffer.from(b.subarray(offset,offset+length)).swap16().toString('utf16le'));
      }
      assert.equal(names.get(1),family);
      assert.equal(names.get(2),weight===700?'Bold':'Regular');
      assert.match(names.get(5),new RegExp(f.version.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&')));
      assert.match(names.get(13),/(OFL|SIL Open Font License)/i);
    }
  }
  assert.match(catalog.fonts.find(x=>x.family==='Meera').license_options,/GPL-3.0-or-later.*font exception/);
});
