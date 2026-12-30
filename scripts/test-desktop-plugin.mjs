import assert from 'node:assert/strict';
import {readFileSync,existsSync,realpathSync} from 'node:fs';
import {resolve,join,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {Client} from '../mcp/node_modules/@modelcontextprotocol/client/dist/index.mjs';
import {StdioClientTransport} from '../mcp/node_modules/@modelcontextprotocol/client/dist/stdio.mjs';
const root=realpathSync(resolve(process.argv[2]??''));
const read=relative=>JSON.parse(readFileSync(join(root,relative),'utf8'));
const manifest=read('plugin.json'),mcp=read('mcp.json'),receipt=read('build-receipt.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(manifest.$schema,'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
assert.equal(manifest.name,'malayalam-caption-kit');
assert.equal(manifest.extensions['com.openai'].requires_local_executor,true);
assert.ok(!manifest.extensions['com.openai'].hooks);
assert.equal(mcp.$schema,'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json');
assert.deepEqual(Object.keys(mcp.mcpServers),['malayalam-caption-kit']);
const entry=mcp.mcpServers['malayalam-caption-kit'];
assert.deepEqual(entry,{type:'stdio',command:'node',args:['${PLUGIN_ROOT}/server/mcp/server.mjs'],cwd:'${PLUGIN_ROOT}'});
const args=entry.args.map(s=>s.replace('${PLUGIN_ROOT}',root));
assert.ok(realpathSync(args[0]).startsWith(root+sep));
assert.equal(receipt.dependencyLockSha256,sha(readFileSync(join(root,'server/mcp/package-lock.json'))));
const contract=read('server/mcp/tool-contract.json');
assert.equal(receipt.toolContractSha256,sha(readFileSync(join(root,'server/mcp/tool-contract.json'))));
assert.ok(!existsSync(join(root,'server/mcp/node_modules/@modelcontextprotocol/client')),'dev-only SDK client should not be packaged');
const c=new Client({name:'mck-packaged-host-test',version:'1.0.0'});
const t=new StdioClientTransport({command:entry.command,args,cwd:entry.cwd.replace('${PLUGIN_ROOT}',root)});
await c.connect(t);
try{
  const {tools}=await c.listTools();
  const observed=tools.map(({name,title,description,inputSchema,annotations})=>({name,title,description,inputSchema,annotations})).sort((a,b)=>a.name.localeCompare(b.name));
  assert.deepEqual(observed,contract.tools);
  assert.deepEqual(observed.map(t=>t.name),receipt.toolNames);
  assert.equal(observed.length,12);
  const call=(name,args={})=>c.callTool({name,arguments:args});
  const caps=(await call('mck_capabilities')).structuredContent;
  assert.equal(caps.network,false);
  const font=await call('mck_font_details',{family:'Nupuram'});assert.ok(font.structuredContent.axes.length);
  assert.ok((await call('mck_font_details',{family:'/etc/passwd'})).isError);
  const sample='1\n00:00:00,000 --> 00:00:04,000\nകേരളം';
  assert.equal((await call('mck_check_captions',{subtitles:sample})).structuredContent.summary.error,0);
  const result=await call('mck_render_title',{text:'കേരളം',style:'heritage'});
  if(receipt.nativeHelpersBundled){
    assert.equal(result.isError??false,false);
    const png=Buffer.from(result.content.find(x=>x.type==='image').data,'base64');
    assert.equal(png.readUInt32BE(16),720);assert.equal(png.readUInt32BE(20),1280);
    assert.equal(sha(png),result.structuredContent.sha256);
    const ass=(await call('mck_export_captions',{subtitles:sample,style:'classic'})).structuredContent;
    assert.equal(sha(Buffer.from(ass.ass)),ass.sha256);
    assert.equal(ass.report.fontIntegrity,'verified-bundled');
    const bilingual=await call('mck_render_title_lockup',{title:'കേരളം',translation:'KERALA',metadata:'CHAPTER 01'});assert.equal(bilingual.isError??false,false);const lockup=Buffer.from(bilingual.content.find(x=>x.type==='image').data,'base64');assert.equal(sha(lockup),bilingual.structuredContent.sha256);assert.equal(bilingual.structuredContent.roles.length,3);
    console.log('PACKAGED NATIVE PNG, LOCKUP & ASS PASS');
  } else {
    assert.ok(result.isError);
    console.log('PACKAGED TEXT/CATALOG PASS; native rendering correctly unavailable');
  }
  console.log('PACKAGED MANIFEST, LOCK, 12 TOOL CONTRACT AND STDIO PASS');
}finally{await c.close();}
