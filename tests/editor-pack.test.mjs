import test from 'node:test';
import assert from 'node:assert/strict';
import {editorPack} from '../dist/index.js';
const source='1\n00:00:00,001 --> 00:00:04,007\nകേരളത്തിന്റെ കഥകൾ';
const valid={title:{kind:'legacy',text:'കേരളം',style:'heritage'},captions:source,format:'srt',captionStyle:'classic',profile:'720x1280'};
test('editor pack rejects ambiguous metadata, whitespace, markup, controls, wrong types and optional ASS timing loss before native helpers',()=>{
  for(const patch of [
    {title:{kind:'legacy',text:'കേരളം',style:'heritage',path:'/tmp/x'}},
    {profile:'4k'},{includeAss:'true'},{format:'ass'},{captions:''},{captions:'x'.repeat(48001)},
    {captions:source.replace('കേരളത്തിന്റെ','<i>കേരളത്തിന്റെ</i>')},
    {captions:source.replace('കേരളത്തിന്റെ','\\Nകേരളത്തിന്റെ')},
    {captions:source.replace('കേരളത്തിന്റെ',' കേരളത്തിന്റെ')},
    {captions:source+' '},{captions:source.replace('00:00:04,007','00:00:04,007 position:20%')},
    {captions:source.replace('1\n','7\n')},
    {captions:source.replace('കേരളത്തിന്റെ കഥകൾ','കേരളം\nകേരളം\nകേരളം')},
    {captions:'WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:0\n\n00:00:00.000 --> 00:00:04.000\nകേരളം',format:'vtt'},
    {captions:'WEBVTT\n\nNOTE preserve\n\n00:00:00.000 --> 00:00:04.000\nകേരളം',format:'vtt'},
    {captions:'WEBVTT\n\ncue-one\n00:00:00.000 --> 00:00:04.000\nകേരളം',format:'vtt'},
    {captions:source.replace('കേരളത്തിന്റെ','\u0000')},
    {captions:source+'\u202e'},{captionStyle:'unknown'},
    {titleStartMs:0},{titleStartMs:2000,titleEndMs:1000},{titleStartMs:null,titleEndMs:1000},
    {includeAss:true},{path:'/tmp/output'}
  ]) assert.throws(()=>editorPack({...valid,...patch}),undefined,JSON.stringify(patch).slice(0,80));
});
