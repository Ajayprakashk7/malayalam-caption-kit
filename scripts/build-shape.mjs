import {spawnSync} from 'node:child_process';
import {mkdirSync, rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url));
const bin=join(root,'native','bin');
mkdirSync(bin,{recursive:true});
const pkg=spawnSync('pkg-config',['--cflags','--libs','pangocairo','pangoft2','fontconfig'],{encoding:'utf8'});
let flags;
if(pkg.status===0) {
  // Standard pkg-config output, no shell interpretation. Paths containing
  // whitespace need a conventional whitespace-free build prefix.
  flags=pkg.stdout.trim().split(/\s+/);
} else if(process.platform==='darwin') {
  const prefix=spawnSync('brew',['--prefix'],{encoding:'utf8'});
  if(prefix.status!==0) throw Error('Install Pango and pkg-config before building the optional checker.');
  const p=prefix.stdout.trim();
  flags=['-I'+join(p,'include','pango-1.0'),'-I'+join(p,'include','glib-2.0'),
    '-I'+join(p,'lib','glib-2.0','include'),'-I'+join(p,'include','harfbuzz'),
    '-I'+join(p,'include','cairo'),'-I'+join(p,'include','freetype2'),'-I'+join(p,'include'),'-L'+join(p,'lib'),
    '-lcairo','-lpangocairo-1.0','-lpangoft2-1.0','-lfontconfig','-lpango-1.0','-lgobject-2.0','-lglib-2.0'];
} else throw Error('Install the Pango development package and pkg-config before building the optional checker.');
const {renameSync}=await import('node:fs');
for(const [source,output] of [['measure.c','mck-pango-measure'],['title.c','mck-pango-title'],['title-lockup.c','mck-pango-title-lockup'],['cue-overlay.c','mck-pango-cue-overlay']]){
  const target=join(bin,output), tmp=target+'.building';
  try {
    const cc=spawnSync(process.env.CC||'cc',['-std=c11','-O2','-Wall','-Wextra','-Werror',join(root,'native',source),'-o',tmp,...flags,'-lm'],{stdio:'inherit'});
    if(cc.status!==0) throw Error('Pango helper compilation failed: '+source);
    renameSync(tmp,target);
    console.log('Built optional Pango helper: '+target);
  } finally {rmSync(tmp,{force:true});}
}
