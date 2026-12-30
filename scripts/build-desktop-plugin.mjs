import {spawnSync} from 'node:child_process';
import {existsSync,lstatSync,mkdirSync,readdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('..',import.meta.url));
const [output,...flags]=process.argv.slice(2);
const allowed=['--native','--online-deps'];
if(!output||output.startsWith('-')||flags.some(f=>!allowed.includes(f))||new Set(flags).size!==flags.length)
  throw Error('Usage: node scripts/build-desktop-plugin.mjs <new-output-directory> [--native] [--online-deps]');
const dest=resolve(output);
if(existsSync(dest)||dest===root||root.startsWith(dest+sep))throw Error('Choose a new, non-ancestor output directory');
const native=flags.includes('--native'),offline=!flags.includes('--online-deps');
if(native&&!['darwin','linux'].includes(process.platform))throw Error('Native helper build is qualified only for macOS/Linux');
const run=(command,args,cwd)=>{
  const result=spawnSync(command,args,{cwd,stdio:'inherit',timeout:120000,windowsHide:true});
  if(result.error||result.status!==0)throw Error('Build step failed: '+command+' '+args[0]);
};
function copy(source,target){
  if(!target.startsWith(dest+sep))throw Error('Unsafe destination');
  const stat=lstatSync(source);
  if(stat.isSymbolicLink())throw Error('Source symlinks are not bundled');
  if(stat.isDirectory()){
    mkdirSync(target,{recursive:true});
    for(const entry of readdirSync(source))copy(join(source,entry),join(target,entry));
  }else if(stat.isFile()){
    mkdirSync(dirname(target),{recursive:true});copyFileSync(source,target);
  }else throw Error('Unsupported source file');
}
// All build sources and dependencies come from this checkout and exact locks.
run('npm',['run','build'],root);
mkdirSync(dest,{recursive:true});
const server=join(dest,'server');
for(const entry of ['plugin.json','mcp.json','skills','README.md'])copy(join(root,'desktop-plugin',entry),join(dest,entry));
copy(join(root,'skills','malayalam-type-studio'),join(dest,'skills','malayalam-type-studio'));
for(const entry of ['dist','src','catalog.json','fonts','browser-fonts','package.json','package-lock.json','tsconfig.json','README.md','LICENSE','THIRD-PARTY.md','SECURITY.md','native/measure.c','native/title.c','native/title-lockup.c','native/cue-overlay.c','scripts/build-shape.mjs','docs/glyph-clinic.md'])
  copy(join(root,entry),join(server,entry));
for(const entry of ['package.json','package-lock.json','server.mjs','worker.mjs','invoke.mjs','tool-contract.json','client-templates.json','README.md'])copy(join(root,'mcp',entry),join(server,'mcp',entry));
run('npm',['ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund',...(offline?['--offline']:[])],join(server,'mcp'));
if(native)run(process.execPath,['scripts/build-shape.mjs'],server);
const contract=JSON.parse(readFileSync(join(server,'mcp/tool-contract.json'),'utf8'));
const receipt={
  schema_version:1,kind:'local-desktop-plugin-candidate',nativeHelpersBundled:native,
  platform:process.platform,arch:process.arch,node:process.version,
  coreVersion:JSON.parse(readFileSync(join(server,'package.json'),'utf8')).version,
  toolNames:contract.tools.map(t=>t.name).sort(),
  dependencyLockSha256:createHash('sha256').update(readFileSync(join(server,'mcp/package-lock.json'))).digest('hex'),
  toolContractSha256:createHash('sha256').update(readFileSync(join(server,'mcp/tool-contract.json'))).digest('hex'),
  status:'built; requires host review and local workflow test; not submitted'
};
writeFileSync(join(dest,'build-receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
console.log('Built candidate (not installed): '+dest);
