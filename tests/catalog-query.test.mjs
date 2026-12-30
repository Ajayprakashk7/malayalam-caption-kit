import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalog} from '../dist/catalog.js';
import {normalizeCatalog,queryTypography,compareSpecimen} from '../dist/catalog-query.js';

test('normalized records have valid joins, license provenance, and unmeasured coverage',()=>{
 const c=loadCatalog(),rows=normalizeCatalog(c);
 assert.equal(rows.length,c.fonts.length+c.caption_styles.length+c.title_styles.length);
 assert.ok(rows.every(r=>r.provenance.assets.length&&r.provenance.status==='catalog-declared'&&r.coverage.status==='unmeasured'));
 const film=rows.find(r=>r.kind==='title'&&r.id==='heritage');
 assert.equal(film.family,'Rachana');assert.equal(film.weight,'bold');
 assert.match(film.provenance.declaredLicenseOptions,/font exception/);
});
test('structured filters compose and distinguish a font with bold from styles using normal',()=>{
 const rows=queryTypography({kind:'title',genre:'history',license:'ofl-1.1',weight:'bold',family:' rachana '});
 assert.equal(rows.length,1);assert.equal(rows[0].id,'heritage');
 assert.deepEqual(queryTypography({kind:'caption',family:'Noto Sans Malayalam',weight:'normal'}),[]);
 assert.ok(queryTypography({kind:'font',use:'display'}).every(r=>r.use.includes('display')));
 assert.equal(queryTypography({query:'weathered bronze',kind:'title'})[0].id,'ember');
 assert.deepEqual(queryTypography({query:'mck pack'}),[]);
 assert.equal(queryTypography({query:''}).length,normalizeCatalog().length);
});
test('bad filters and malformed catalog records fail closed',()=>{
 for(const filter of [{kind:'bogus'},{weight:'500'},{source:'https://example.com'},{query:'x'.repeat(201)}])assert.throws(()=>queryTypography(filter),/Invalid catalog/);
 const cases=[
 c=>c.fonts.push({...c.fonts[0],family:c.fonts[0].family.toLowerCase()}),
 c=>c.fonts[0].files[0].path='fonts/../unknown.ttf',
 c=>c.fonts[0].files[0].sha256='x'.repeat(64),
 c=>c.fonts[0].source='https://user:password@example.com/',
 c=>c.fonts[0].license_file='fonts/licenses/../../foo.txt',
 c=>c.title_styles[0].font='Unsupported',
 c=>c.title_styles[0].weight='bold',
 c=>c.title_styles.push({...c.title_styles[0]})
 ];
 for(const tamper of cases){const c=loadCatalog();tamper(c);assert.throws(()=>normalizeCatalog(c),/Invalid catalog/);}
});
test('specimen rejects controls, lone surrogates, unbounded text and unknown settings without native helper',()=>{
 for(const text of ['', 'x'.repeat(8193),'x\n'.repeat(12)+'x','<i>മലയാളം</i>','x\u0000','x\uD800'])
  assert.throws(()=>compareSpecimen(text));
 for(const option of [{profile:'bogus'},{fontSizePx:0},{fontSizePx:300},{kind:'title'}])
  assert.throws(()=>compareSpecimen('മലയാളം',option));
 const no=compareSpecimen('മലയാളം',{family:'No matching family'});
 assert.deepEqual(no.results,[]);
});
