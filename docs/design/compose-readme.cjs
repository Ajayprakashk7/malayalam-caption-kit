const fs=require('fs'),path=require('path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const executablePath=process.env.CHROMIUM_EXECUTABLE;
const [sourceArg,nativeArg,outputArg]=process.argv.slice(2);
if(!sourceArg||!nativeArg||!outputArg)throw Error('Usage: node compose-readme.cjs <repo-root> <native-evidence-directory> <new-output-directory>');
const source=path.resolve(sourceArg),native=path.resolve(nativeArg),output=path.resolve(outputArg);
fs.mkdirSync(output,{recursive:false});
const image=(f)=>'data:image/png;base64,'+fs.readFileSync(path.join(native,f+'.png')).toString('base64');
const font=(f)=>'data:font/ttf;base64,'+fs.readFileSync(path.join(source,'fonts',f)).toString('base64');
const comparison=JSON.parse(fs.readFileSync(path.join(native,'compare.json')));
const renderInput=(family)=>comparison.find(r=>r.font===family);
const css=`
@font-face{font-family:NotoML;src:url(${font('NotoSansMalayalam-variable.ttf')}) format('truetype');font-weight:100 900}
@font-face{font-family:Rachana;src:url(${font('Rachana-Regular.ttf')})}
@font-face{font-family:Meera;src:url(${font('Meera-Regular.ttf')})}
@font-face{font-family:NotoSerifML;src:url(${font('NotoSerifMalayalam-variable.ttf')});font-weight:100 900}
*{box-sizing:border-box}html,body{margin:0}body{font-family:Helvetica Neue,Helvetica,sans-serif;background:#ede9df;color:#20201d}
.art{width:1200px;position:relative;overflow:hidden;border:1px solid rgba(25,28,22,.12)}
.mono{font:500 27px/1.2 "SF Mono",Menlo,monospace;letter-spacing:-.04em}
small{font-size:26px}.index{font-size:28px;letter-spacing:.08em;text-transform:uppercase;font-weight:700}
.crop{display:block;max-width:100%;height:auto}
.hero{width:960px;background:#1c211e;color:#f1eee3;height:560px;padding:30px 40px}
.hero .rule{position:absolute;top:90px;left:40px;right:40px;border-top:1px solid #758075}
.hero-top{display:flex;justify-content:space-between;align-items:baseline}
.hero .spec{position:absolute;top:114px;left:40px;width:880px;height:255px;display:flex;align-items:center;justify-content:center}
.hero .spec img{width:810px;max-width:810px}
.hero .baseline{position:absolute;left:40px;right:40px;top:390px;display:flex;justify-content:space-between;color:#bbbfb0;padding-top:13px;border-top:1px solid #758075}
.hero .brand{position:absolute;bottom:40px;left:40px;font-family:Georgia,serif;font-weight:500;font-size:56px;line-height:1;letter-spacing:-.065em}
.hero .stamp{position:absolute;bottom:42px;right:40px;font-size:22px;font-weight:700;color:#f0ba85;text-align:right;letter-spacing:-.035em}
.spread{height:910px;background:#eee9df;padding:37px 48px}
.spread header{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #242620;padding-bottom:17px}
.spread header h2{font-family:Georgia,serif;font-weight:normal;font-size:58px;letter-spacing:-.055em;margin:0;line-height:.96}
.spread header small{font-size:26px;line-height:1.2;text-align:right}
.trio{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:340px 340px;gap:12px;margin-top:16px}
.sample{position:relative;overflow:hidden}
.sample .crop{position:absolute;left:30px;right:30px;top:50%;transform:translateY(-50%);width:calc(100% - 60px)}
.sample label{position:absolute;top:17px;left:24px;font-size:29px;font-weight:700;line-height:1.15}
.sample footer{position:absolute;bottom:16px;left:24px;right:21px;font-size:22px;letter-spacing:-.02em}
.s1{background:#33271c;color:#f2d39d}
.s2{background:#a83027;color:#fff4d6}
.s3{background:#d8d2c1;color:#282927}
.s4{background:#1b2722;color:#e3eddd}
.measure{height:885px;background:#eee9df;padding:38px 48px}
.measure header{display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #20201d;padding-bottom:12px;margin-bottom:4px}
.measure h2{font:normal 58px/.95 Georgia,serif;letter-spacing:-.05em;margin:0}
.measure header span{font-size:25px}
.measure .desc{font:500 27px/1.4 Helvetica Neue;margin:13px 0 8px;color:#474841}
.measure .row{display:grid;grid-template-columns:300px minmax(0,1fr) 140px;align-items:center;gap:20px;min-height:190px;border-bottom:1px solid #9c9c91;position:relative}
.measure .family{font-size:31px;font-weight:700;line-height:1.1;letter-spacing:-.045em}
.measure .family small{display:block;font-weight:400;font-size:22px;color:#565a50;margin-top:7px;line-height:1.2}
.measure .specimen{font-size:43px;line-height:1.35;white-space:nowrap;position:relative}
.measure .track{height:11px;background:#dad8ce;margin-top:6px;width:100%}
.measure .track div{background:#687e60;height:11px}
.measure .num{font:600 45px/1 Helvetica Neue;letter-spacing:-.05em;text-align:right}
.measure .num small{display:block;font-size:23px;font-weight:400;color:#51544a;letter-spacing:-.02em}
.measure .foot{font-size:23px;letter-spacing:-.015em;color:#434a40;margin-top:18px;display:flex;justify-content:space-between}
.editor{height:1000px;background:#eae6da;padding:35px 46px}
.editor header{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #252720;padding-bottom:15px}
.editor h2{font:normal 58px/.95 Georgia,serif;margin:0;letter-spacing:-.055em}
.editor header small{font-size:26px}
.editor .layout{display:grid;grid-template-columns:430px 1fr;gap:44px;margin-top:30px}
.plate{background:#25312a;height:710px;width:400px;margin-left:14px;position:relative;outline:1px solid #454f44}
.plate img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.plate .safe{position:absolute;top:18.05%;left:11.11%;right:22.22%;bottom:24.14%;border:1px dashed #bcc9ac;pointer-events:none}
.plate .tag{position:absolute;top:24px;left:24px;color:#e9e7db;font-size:23px;font-weight:700;letter-spacing:-.01em}
.plate .tag-bottom{position:absolute;bottom:22px;left:24px;color:#c1ceb7;font-size:22px}
.editor .arttext{padding-top:6px}
.editor .file{font:bold 33px/1 Helvetica Neue;letter-spacing:-.04em;border-bottom:1px solid #86897e;padding:0 0 16px;margin-bottom:18px}
.editor .file span{float:right;font-size:23px;font-weight:500;color:#62665a;line-height:1.45}
.editor .time{font:500 25px/1.1 Menlo,monospace;color:#52624d;margin-bottom:8px}
.editor .cue{font:500 39px/1.35 NotoML;letter-spacing:0;line-height:1.35;margin-bottom:19px;white-space:nowrap}
.editor .fileline{font-size:28px;padding:13px 0;border-bottom:1px solid #a7a79e;letter-spacing:-.035em}
.editor .fileline span{font-size:23px;float:right;line-height:1.5;color:#66695e}
.editor .detail{height:118px;background:#25312a;margin-bottom:16px;padding:12px 20px;display:flex;gap:20px;align-items:center;color:#c1ceb7}.editor .detail .crop{max-width:220px;max-height:94px;width:auto;height:auto}.editor .detail span{font-size:25px;line-height:1.2}.editor .bottom{position:absolute;bottom:35px;left:46px;right:46px;border-top:1px solid #343834;padding-top:17px;display:flex;justify-content:space-between;font-size:25px}
`;
const svg=(name,klass='crop')=>`<img class="${klass}" ${klass==='crop'?'data-crop=""':''} src="${image(name)}">`;
const hero=`<section class="art hero"><div class="hero-top"><span class="index">Malayalam / type studio</span><span class="mono">Specimen № 01</span></div><div class="rule"></div><div class="spec">${svg('lumen')}</div><div class="baseline"><span class="mono">Lumen — Noto Serif Malayalam</span><span class="mono">Native · 1080×1920</span></div><div class="brand">Letterforms in motion.</div><div class="stamp">Free &amp; open source<br>Version 2.1</div></section>`;
const spread=`<section class="art spread"><header><h2>One word.<br>Four voices.</h2><small>Original native title treatments<br>Same Malayalam specimen</small></header><div class="trio"><div class="sample s1"><label>01 — Heritage</label>${svg('heritage')}<footer>Rachana · brass &amp; ivory</footer></div><div class="sample s2"><label>02 — Kinetic</label>${svg('kinetic')}<footer>Nupuram · fixed slant &amp; weight</footer></div><div class="sample s3"><label>03 — Risograph</label>${svg('risograph')}<footer>Malini · ink registration</footer></div><div class="sample s4"><label>04 — Etched</label>${svg('etched')}<footer>Nupuram Calligraphy · carved contour</footer></div></div></section>`;
const row=(family,style,cssName,weight)=>{let r=renderInput(family),l=r.lines[0];return `<div class="row"><div class="family">${family}<small>${style} · ${r.fontSizePx}px · ${r.weight}</small></div><div><div class="specimen" style="font-family:${cssName};font-weight:${weight}">കേരളത്തിന്റെ കഥകൾ</div><div class="track"><div style="width:${(l.widthPx/r.usableWidthPx)*100}%"></div></div></div><div class="num">${l.widthPx}<small>px wide</small></div></div>`};
const measure=`<section class="art measure"><header><h2>Measure the words.</h2><span class="index">Native evidence</span></header><div class="desc">Same 10 graphemes · 3 bundled families · horizontal fit at each preset’s actual size</div>${row('Noto Sans Malayalam','Classic','NotoML',700)}${row('Noto Serif Malayalam','Cinema','NotoSerifML',400)}${row('Meera','Classic Text','Meera',400)}<div class="foot"><span>◆ Widths from actual Pango report</span><span>Browser specimens · not final render</span></div></section>`;
const editor=`<section class="art editor"><header><h2>From words to files.</h2><small>ACTUAL EDITOR PACK · 720×1280</small></header><div class="layout"><div><div class="plate"><span class="tag">title.png · 9:16</span><div class="safe"></div>${svg('pack-title','actual')}<span class="tag-bottom">Transparent title · shown on dark backing</span></div></div><div class="arttext"><div class="detail">${svg('pack-title')}<span>Native title detail<br>Unchanged transparent PNG</span></div><div class="file">captions.srt <span>2 editable cues</span></div><div class="time">00:00:00,000 → 00:00:03,800</div><div class="cue">കേരളത്തിന്റെ കഥകൾ</div><div class="time">00:00:04,100 → 00:00:08,000</div><div class="cue">കാലം മറന്നിട്ടില്ല.</div><div class="fileline">fonts/ <span>3 original TTFs + licenses</span></div><div class="fileline">style-recipe.json <span>Fit + font evidence</span></div><div class="fileline">placement.json <span>Title timing &amp; canvas</span></div><div class="fileline">manifest.json <span>SHA-256 per member</span></div></div></div><div class="bottom"><span>13 declared files verified · source SRT preserved</span><span>Manual import · no editor render claim</span></div></section>`;
(async()=>{const b=await chromium.launch({executablePath,headless:true});try{for(const [name,markup] of Object.entries({hero,spread,measure,editor})){const page=await b.newPage({viewport:{width:1200,height:1000},deviceScaleFactor:1});await page.setContent('<html><style>'+css+'</style>'+markup+'</html>');await page.evaluate(async()=>{await document.fonts.ready;for(const img of Array.from(document.querySelectorAll('img[data-crop]'))){await img.decode();const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;ctx.drawImage(img,0,0);const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);let x0=canvas.width,y0=canvas.height,x1=0,y1=0;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(data[(y*canvas.width+x)*4+3]>0){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}const crop=document.createElement('canvas');crop.width=x1-x0+1;crop.height=y1-y0+1;crop.getContext('2d').drawImage(canvas,x0,y0,crop.width,crop.height,0,0,crop.width,crop.height);img.src=crop.toDataURL();await img.decode();}for(const img of document.images)await img.decode();});await page.locator('.art').screenshot({path:path.join(output,name+'.png')});await page.close();}}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
