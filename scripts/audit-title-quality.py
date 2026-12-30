import argparse,os,sys,subprocess,math,json,base64,hashlib,pathlib,html,re,statistics
# Optional engineering audit, not a production renderer. Uses only checked-in
# font data, original title sample, local compiler and ffmpeg; outputs a new
# explicitly supplied directory. No footage, provider, network or user data.
parser=argparse.ArgumentParser(description="Measure native title face contrast on four synthetic swatches")
parser.add_argument("output",type=pathlib.Path,help="new output directory")
parser.add_argument("--profile",choices=["720","1080","both"],default="both")
parser.add_argument("--enforce",action="store_true",help="fail if a declared intended-background face contrast proxy is below 3:1")
parser.add_argument("--style",action="append",help="exact style ID; repeat to restrict audit")
args=parser.parse_args()
root=pathlib.Path(__file__).resolve().parent.parent
if args.output.is_symlink():raise SystemExit("Refuse a symlink output directory")
out=args.output.resolve()
if out.exists() or out.is_symlink() or not out.parent.is_dir():raise SystemExit("Choose a new output directory in an existing location")
out.mkdir(exist_ok=False);phase="review";cat=json.loads((root/'catalog.json').read_text())
styles=cat['title_styles']
if args.style:
    if not set(args.style).issubset({x["id"] for x in styles}):raise SystemExit("Unknown style ID")
    styles=[x for x in styles if x["id"] in args.style]
sample='നിഴലിന്റെ\nദേശങ്ങൾ';(out/'title.txt').write_text(sample)
# Actual native glyph mask using the same layout, fitted font size, and path.
# Test-only temporary compiler source; no change to shipped rendering API.
s=(root/'native/title.c').read_text();needle='    double k=w/720.0;';assert s.count(needle)==1
s=s.replace(needle,'''    if(getenv("MCK_TEST_FACE_MASK")){cairo_append_path(cr,path);cairo_set_source_rgb(cr,1,1,1);cairo_fill(cr);if(cairo_surface_write_to_png(surface,argv[5])==CAIRO_STATUS_SUCCESS){printf("%d\\n",size);rc=0;}goto done;}
'''+needle)
(out/'mask.c').write_text(s)
try:
    pkg=subprocess.run(["pkg-config","--cflags","--libs","pangocairo","pangoft2","fontconfig"],check=True,capture_output=True,text=True)
    flags=pkg.stdout.split()
except (OSError,subprocess.CalledProcessError):
    p=subprocess.check_output(["brew","--prefix"],text=True).strip()
    flags=["-I"+p+"/include/"+d for d in ["pango-1.0","glib-2.0","harfbuzz","cairo","freetype2"]]+["-I"+p+"/lib/glib-2.0/include","-I"+p+"/include","-L"+p+"/lib","-lcairo","-lpangocairo-1.0","-lpangoft2-1.0","-lfontconfig","-lpango-1.0","-lgobject-2.0","-lglib-2.0"]
subprocess.run(['cc','-std=c11','-O2','-Wall','-Wextra','-Werror',str(out/'mask.c'),'-o',str(out/'mask'),*flags,'-lm'],check=True)
bg_names=['charcoal','ivory','teal dusk','high-detail']
# Originated procedural swatches; no imagery from outside. Values are sRGB.
def background(n,x,y,w,h):
 X=x/w;Y=y/h
 if n==0:return (25,29,34)
 if n==1:return (231,224,211)
 if n==2:return (max(0,round(38+31*X+8*math.sin(Y*8))),max(0,round(75+23*X+10*math.cos(Y*7))),max(0,round(84+22*X+8*math.sin(Y*12))))
 c=((int(X*35)+int(Y*63))%2);wave=(math.sin(X*90+Y*73)+1)*.5
 return (round(35+155*c+25*wave),round(39+137*c+45*wave),round(45+119*c+35*wave))
def rgb(v):return tuple(max(0,min(255,int(x))) for x in v)
lin=[(x/255/12.92 if x/255<=.04045 else ((x/255+.055)/1.055)**2.4) for x in range(256)]
def lum(c):return .2126*lin[c[0]]+.7152*lin[c[1]]+.0722*lin[c[2]]
def contrast(a,b):
 A,B=lum(a),lum(b); return (max(A,B)+.05)/(min(A,B)+.05)
def comp(a,b):
 f=a[3]/255;return tuple(round(a[i]*f+b[i]*(1-f)) for i in range(3))
def decode(path):
 return subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-'])
records=[]
profiles=[(720,1280),(1080,1920)] if args.profile=='both' else [(720,1280)] if args.profile=='720' else [(1080,1920)]
for w,h in profiles:
 for style in styles:
  sid=style['id'];png=out/f'{sid}-{w}.png';mask=out/f'mask-{sid}-{w}.png'
  subprocess.run(['node',str(root/'dist/cli.js'),'title',str(out/'title.txt'),str(png),'--title-style',sid,'--profile',f'{w}x{h}'],check=True,stdout=subprocess.DEVNULL)
  mp=subprocess.run([str(out/'mask'),sid,str(w),str(h),str(root/'fonts'),str(mask)],input=sample.encode(),env={**os.environ,'MCK_TEST_FACE_MASK':'1'},capture_output=True,check=True)
  a=decode(png);m=decode(mask);assert len(a)==len(m)==w*h*4
  idx=[i for i in range(0,len(m),4) if m[i+3]>=240];assert idx
  # Compare face interiors to intended panel for printed paper modes, otherwise backing swatch. Face mask excludes shadows/extrusions. Edge proxy samples composited outline adjacent to face separately.
  panel=sid in ['risograph','rit-indira']; vals=[]; allAlpha=[]
  for j in range(4):
   cs=[]; under=[]
   for i in idx:
    p=i//4;x=p%w;y=p//w;bg=rgb(background(j,x,y,w,h))
    col=comp(a[i:i+4],bg)
    cs.append(contrast(col,(252,232,163) if panel else bg))
    under.append(col)
   cs.sort();n=len(cs)
   vals.append({'background':bg_names[j],'p10':round(cs[int((n-1)*.10)],2),'median':round(statistics.median(cs),2),'fractionBelow3':round(sum(x<3 for x in cs)/n,4),'reference':'printed paper panel' if panel else 'underlying swatch'})
  # Measure face color vs opaque local edge outside mask (outline/extrusion proxy); cannot establish user-recognized letters.
  edgePairs=[]
  for i in idx:
   pixel=i//4;x=pixel%w;y=pixel//w
   if x<4 or x>=w-4 or y<4 or y>=h-4:continue
   for di in (-4,4,-4*w,4*w,-8,8,-8*w,8*w):
    j=i+di
    if m[j+3]<16 and a[j+3]>=220:
     edgePairs.append(contrast(a[i:i+3],a[j:j+3]));break
  alphaPixels=sum(a[i+3]>0 for i in range(0,len(a),4))
  rec={'style':sid,'profile':f'{w}x{h}','pngSha256':hashlib.sha256(png.read_bytes()).hexdigest(),'maskSha256':hashlib.sha256(mask.read_bytes()).hexdigest(),'fontSize':int(mp.stdout.strip()),'facePixels':len(idx),'nonzeroAlphaPixels':alphaPixels,'faceToAlphaRatio':round(len(idx)/alphaPixels,4),'edgeSamples':len(edgePairs),'medianFaceToOpaqueEdgeRatio':round(statistics.median(edgePairs),2) if edgePairs else None,'contrast':vals}
  records.append(rec);print(sid,w,[(x['background'],x['p10'],x['fractionBelow3']) for x in vals], 'edge',rec['medianFaceToOpaqueEdgeRatio'],flush=True)
(out/'report.json').write_text(json.dumps({'scope':'Fixed synthetic swatches and exact native face mask; pixel-level contrast proxies, not WCAG or creative/native-language approval. Panel styles measured against panel.','sample':sample,'records':records},indent=2,ensure_ascii=False))
# Browser QA pages: crop only fully transparent margins, verify every cropped
# RGBA pixel, and fit the complete artwork within each tile. Numeric swatches
# are the procedural fields above; CSS shows representative scene fields.
def crop_complete_art(source,dest,w,h):
 rgba=decode(source);assert len(rgba)==w*h*4
 points=[i//4 for i in range(3,len(rgba),4) if rgba[i]>0];assert points
 left=max(0,min(p%w for p in points)-12);right=min(w-1,max(p%w for p in points)+12)
 top=max(0,min(p//w for p in points)-12);bottom=min(h-1,max(p//w for p in points)+12)
 cw,ch=right-left+1,bottom-top+1
 subprocess.run(["ffmpeg","-v","error","-i",str(source),"-vf",f"crop={cw}:{ch}:{left}:{top}:exact=1","-frames:v","1","-pix_fmt","rgba","-n",str(dest)],check=True)
 expected=b"".join(rgba[(y*w+left)*4:(y*w+right+1)*4] for y in range(top,bottom+1))
 assert decode(dest)==expected,"Proof crop changed decoded pixels"
 return dest
css='''*{box-sizing:border-box}body{margin:0;background:#111418;color:#eaedf0;font:15px system-ui}header{padding:24px 36px}h1{font-size:28px;margin:0 0 6px}h2{margin:0;font-size:17px}small{color:#bebfc0}.row{padding:12px 36px;border-top:1px solid #35383e}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-top:8px}.art{height:172px;padding:10px;display:flex;align-items:center;justify-content:center;overflow:visible}.art img{display:block;width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain}.art0{background:#191d22}.art1{background:#e7e0d3}.art2{background:linear-gradient(105deg,#2a4a54,#547678)}.art3{background:repeating-conic-gradient(#535665 0% 25%,#d0b9a1 25% 50%) 0/19px 19px}.label{text-align:center;padding:5px;color:#c1c3c6;background:#242831}'''
for k in range(0,len(styles),5):
 rows=[]
 for style in styles[k:k+5]:
  sid=style['id'];r=next(x for x in records if x['style']==sid and x['profile']==f'{profiles[0][0]}x{profiles[0][1]}')
  pw,ph=profiles[0]; source=out/f'{sid}-{pw}.png'
  b=base64.b64encode(crop_complete_art(source,out/f'proof-crop-{sid}-{pw}.png',pw,ph).read_bytes()).decode()
  cards=[]
  for j,n in enumerate(bg_names):
   q=r['contrast'][j];cards.append(f'<div><div class="art art{j}"><img src="data:image/png;base64,{b}"/></div><div class="label">{n} · p10 {q["p10"]}:1</div></div>')
  rows.append(f'<section class="row"><h2>{html.escape(sid)} · {html.escape(style["font"])}</h2><small>{html.escape(style["effect"])}</small><div class="grid">'+''.join(cards)+'</div></section>')
 (out/f'proof-{k//5+1}.html').write_text(f'<!doctype html><meta charset="utf-8"><style>{css}</style><header><h1>Native title audit — {phase}</h1><small>Complete glyphs and exact same words. Four representative scene fields; numerical contrast from corresponding procedural swatches, not a universal readability verdict.</small></header>'+''.join(rows))

# A bounded regression, not a claim of human readability. Use only the
# intended background: dark field for luminous titles, ivory for dark
# editorial inks, opaque printed-paper field for both panel modes.
if args.enforce:
    failed=[]
    for r in records:
        index=1 if r["style"] in ("press","rit-lekha") else 0
        metric=r["contrast"][index]
        if metric["p10"]<3 or metric["fractionBelow3"]>.10:
            failed.append((r["style"],r["profile"],metric["p10"],metric["fractionBelow3"]))
    if failed:raise SystemExit("Intended-background face contrast proxy below floor: "+str(failed))
