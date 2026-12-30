import test from 'node:test';
import assert from 'node:assert/strict';
import {cueOverlayPack} from '../dist/index.js';
const src='1\n00:00:00,001 --> 00:00:03,800\nകേരളത്തിന്റെ കഥകൾ\n\n2\n00:00:04,100 --> 00:00:08,000\nകാലം മറന്നിട്ടില്ല.\n';
const base={captions:src,format:'srt',captionStyle:'classic',profile:'720x1280',fps:'24',durationMs:8000};
test('cue overlays reject invalid inputs, timing, unknown frame rate, and excessive unique artwork before output',()=>{
  for(const patch of [
    {fps:'23.976'},{fps:'0'},{fps:null},{fps:'__proto__'},{profile:'4k'},{durationMs:7999},{durationMs:600001},
    {durationMs:8000.5},{captions:src.replace('04,100','03,700')},
    {captions:'1\n00:00:00,001 --> 00:00:00,002\nകേരളം'},
    {captions:src.replace('കേരളത്തിന്റെ','<i>കേരളത്തിന്റെ</i>')},{captions:src.replace('കേരളത്തിന്റെ','\u0000')},
    {captions:src.replace('കേരളത്തിന്റെ','ികേരളത്തിന്റെ')},{format:'ass'},{captionStyle:'unknown'},{path:'/tmp/foo'}
  ])assert.throws(()=>cueOverlayPack({...base,...patch}),undefined,JSON.stringify(patch));
  const blocks=Array.from({length:25},(_,i)=>`${i+1}\n00:${String(Math.floor((i*4)/60)).padStart(2,'0')}:${String((i*4)%60).padStart(2,'0')},000 --> 00:${String(Math.floor((i*4+3)/60)).padStart(2,'0')}:${String((i*4+3)%60).padStart(2,'0')},000\nകേരളം ${i}`).join('\n\n');
  assert.throws(()=>cueOverlayPack({...base,captions:blocks,durationMs:100000}),/24 unique/);
});
