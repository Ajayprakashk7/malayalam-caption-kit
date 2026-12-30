import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalog,startStudio} from '../dist/index.js';
test('Gallery entry renders discovery controls, explicit native/browser counts and default Fonts filter',async()=>{
 const {server,origin}=await startStudio();
 try{
  const html=await (await fetch(origin)).text();
  assert.match(html,/id="font-count">–<\/b> independent native families/);
  assert.match(html,/id="browser-color-count">–<\/b> browser-only color/);
  assert.match(html,/id="quick-search"[^>]*role="search"/);
  assert.match(html,/id="quick-query"[^>]*type="search"/);
  assert.ok(html.indexOf('id="quick-search"')<html.indexOf('class="masthead-sample discovery-sample"'));
  assert.match(html,/data-kind="font" aria-pressed="true"/);
  assert.match(html,/id="hero-titles"[^>]*data-task="title"/);
  assert.match(html,/id="hero-fonts"[^>]*data-task="font"/);
  assert.match(html,/id="hero-captions"[^>]*data-task="caption"/);
  assert.match(html,/id="font-facets"[^>]*aria-label="Filter typefaces by use"/);
  assert.match(html,/id="related-count"/);
  assert.match(html,/<details id="facet-search"[^>]*open>/);
  assert.match(html,/id="facet-search-state"/);
  assert.ok(html.indexOf('class="masthead-sample discovery-sample"')<html.indexOf('class="discovery-paths"'));
  assert.match(html,/data-task="font" aria-label="Choose a typeface, compare and get font files"/);
  assert.match(html,/data-task="title" aria-label="Design a film title"/);
  assert.match(html,/data-task="caption" aria-label="Style readable captions"/);
  const catalog=loadCatalog();
  const fonts=await(await fetch(origin+'/api/find?kind=font')).json();
  assert.equal(fonts.length,catalog.fonts.length);
  const titles=await(await fetch(origin+'/api/find?kind=title')).json();
  assert.equal(titles.length,catalog.title_styles.length);
  assert.ok(fonts.every(x=>x.kind==='font'&&!catalog.browser_only_fonts.some(f=>f.family===x.record.family)));
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
