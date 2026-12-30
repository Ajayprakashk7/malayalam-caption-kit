import test from 'node:test';
import assert from 'node:assert/strict';
import {renderTitleLockup} from '../dist/index.js';
const valid={title:'മലയാളം',translation:'MALAYALAM',metadata:'EPISODE 01'};
test('Lockup input validation is independent from optional native helper',()=>{
 for(const bad of [null,[],{...valid,font:'/tmp/anything.ttf'},{...valid,theme:'__proto__'},{...valid,theme:{}},{...valid,layout:'left-ish'},{...valid,title:'ENGLISH'},{...valid,title:'ിഅ'},{...valid,title:'മലയാളം\0'},{...valid,title:'മലയാളം\nരണ്ട്\nമൂന്ന്'},{...valid,translation:'മലയാളം'},{...valid,translation:'hello\nthere'},{...valid,translation:'X'.repeat(57)},{...valid,metadata:'x'.repeat(25)},{...valid,metadata:'one\u202etwo'},{...valid,title:'\tമലയാളം'},{...valid,translation:'hello\n'},{...valid,metadata:'\u000b'},{...valid,metadata:'\n'}]){
   assert.throws(()=>renderTitleLockup(bad),/Invalid|Lockup|Title lockup/);
 }
 assert.throws(()=>renderTitleLockup(valid,720,1920),/profile/);
});
