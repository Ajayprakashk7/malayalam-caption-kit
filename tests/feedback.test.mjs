import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../studio/feedback.js',import.meta.url),'utf8');
function recorder(){const sandbox={};vm.runInNewContext(source,sandbox);return sandbox.MCKFeedback.create();}
const plain=value=>JSON.parse(JSON.stringify(value));
test('diagnostics defaults off and never records before explicit consent',()=>{const r=recorder();r.event('view_library');r.attempt('title')('success');assert.equal(r.report(),null);r.setEnabled(true);assert.deepEqual(plain(r.report().counts),{});});
test('allowlisted fixed event counters only, no user text or arbitrary properties',()=>{const r=recorder();r.setEnabled(true);r.event('view_compare');r.event('SECRET synthetic text');r.attempt('private path')('success');const done=r.attempt('title');done('error');done('success');assert.deepEqual(plain(r.report().counts),{view_compare:1,title_attempt:1,title_error:1});assert.ok(!JSON.stringify(r.report()).includes('SECRET'));});
test('disable or clear wipes counts and invalidates in-flight records',()=>{const r=recorder();r.setEnabled(true);const done=r.attempt('editor_pack');r.clear();done('success');assert.deepEqual(plain(r.report().counts),{});const pending=r.attempt('title');r.setEnabled(false);assert.equal(r.report(),null);r.setEnabled(true);pending('error');assert.deepEqual(plain(r.report().counts),{});});
test('counts saturate and no user data/network/persistence APIs are present',()=>{const r=recorder();r.setEnabled(true);for(let i=0;i<1200;i++)r.event('view_editor');assert.equal(r.report().counts.view_editor,999);assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|Date\.now)\b/);});
