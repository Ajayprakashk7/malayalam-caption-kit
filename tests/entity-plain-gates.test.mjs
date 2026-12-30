import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSubtitles,writeSubtitles,convert,checkShapedWidth,compareSpecimen,editorPack,VERTICAL_720,plainToAssText} from '../dist/index.js';
const srt=text=>`1\n00:00:00,001 --> 00:00:04,007\n${text}`;
const vtt=text=>`WEBVTT\n\n00:00:00.001 --> 00:00:04.007\n${text}`;
const pack=(text,format)=>({title:{kind:'legacy',text:'കേരളം',style:'heritage'},captions:(format==='srt'?srt:vtt)(text),format,captionStyle:'classic',profile:'720x1280'});
const entities=['&#X41;','&#x41;','&#65;','&frac12;','&sup2;','&amp;','&NotGreaterLess;'];
test('plain-text conversion, shape, compare and editor pack reject all semicolon-terminated entity forms',()=>{
 for(const entity of entities){
  const text=`കേരളം ${entity}`;
  assert.throws(()=>plainToAssText(text),/markup/i,entity);
  assert.throws(()=>convert(srt(text),'vtt','sample.srt'),/entity/i,entity);
  assert.throws(()=>convert(vtt(text),'srt','sample.vtt'),/entity/i,entity);
  assert.throws(()=>compareSpecimen(text,{family:'Rachana'}),/plain specimen/i,entity);
  for(const fmt of ['srt','vtt']){
   const source=(fmt==='srt'?srt:vtt)(text),doc=parseSubtitles(source,`sample.${fmt}`);
   assert.throws(()=>checkShapedWidth(doc,VERTICAL_720,'Rachana'),/markup\/entities/i,`${fmt}: ${entity}`);
   assert.throws(()=>editorPack(pack(text,fmt)),/markup or escapes/i,`${fmt}: ${entity}`);
   assert.equal(doc.cues[0].text,text);assert.equal(doc.cues[0].startMs,1);assert.equal(doc.cues[0].endMs,4007);
  }
 }
});
test('ordinary literal ampersands and same-format entity preservation remain intact',()=>{
 for(const text of ['കേരളം & കഥ','R&D','A&B2','കേരളം &amp without semicolon']){
  assert.equal(plainToAssText(text),text);
  const result=parseSubtitles(convert(srt(text),'vtt','sample.srt'),'sample.vtt');
  assert.equal(result.cues[0].text,text);assert.equal(result.cues[0].startMs,1);assert.equal(result.cues[0].endMs,4007);
 }
 const doc=parseSubtitles(vtt('കേരളം &#X41; &frac12;'),'sample.vtt');
 assert.equal(parseSubtitles(writeSubtitles(doc,'vtt'),'copy.vtt').cues[0].text,doc.cues[0].text);
});
test('plain gate continues to reject malformed controls and metadata',()=>{
 const text='കേരളം\u0000';
 assert.throws(()=>editorPack(pack(text,'srt')),/controls/i);
 assert.throws(()=>compareSpecimen(text,{family:'Rachana'}),/plain specimen/i);
 assert.throws(()=>checkShapedWidth({format:'srt',cues:[{index:1,startMs:1,endMs:4007,text}]},VERTICAL_720,'Rachana'),/control/i);
 assert.throws(()=>editorPack({...pack('കേരളം','vtt'),captions:'WEBVTT\n\nNOTE private\n\n00:00:00.001 --> 00:00:04.007\nകേരളം'}),/plain cues/i);
});
