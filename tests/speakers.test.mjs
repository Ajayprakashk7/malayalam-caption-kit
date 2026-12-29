import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixDocument} from '../dist/index.js';

test('adjacent speakers remain separate even with short cues', () => {
  const doc = {format:'ass', cues:[
    {index:1,startMs:0,endMs:450,text:'നീ വന്നോ?',style:'A',name:'അമ്മ'},
    {index:2,startMs:450,endMs:800,text:'വന്നു.',style:'B',name:'മകൻ'}
  ]};
  const snapshot = structuredClone(doc.cues);
  const result = fixDocument(doc);
  assert.deepEqual(JSON.parse(JSON.stringify(result.document.cues)), snapshot);
  assert.throws(() => fixDocument(doc,{mergeShortCues:true}),/merging/);
});
