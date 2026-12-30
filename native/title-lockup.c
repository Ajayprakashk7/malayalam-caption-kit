/* SPDX-License-Identifier: MIT - original bounded bilingual title composition. */
#include <pango/pangocairo.h>
#include <pango/pangofc-fontmap.h>
#include <fontconfig/fontconfig.h>
#include <cairo.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>

typedef struct {const char *id,*family;PangoWeight weight;double top[3],bottom[3],accent[3];} Theme;
static const Theme themes[]={
 {"monsoon","Gayathri",PANGO_WEIGHT_BOLD,{.94,1,.90},{.39,.79,.66},{.76,.92,.76}},
 {"heritage","Rachana",PANGO_WEIGHT_BOLD,{1,.99,.84},{.86,.64,.32},{.97,.80,.55}},
 {"noir","Anek Malayalam",PANGO_WEIGHT_BOLD,{.96,.99,1},{.49,.75,.88},{.70,.88,.97}}
};
typedef struct {PangoLayout *layout;PangoRectangle ink;int size,y0,y1,x0,x1,minx,maxx,miny,maxy,count;const char *family,*id;} Role;
static int family_ok(PangoLayout *layout,const char *family){
 PangoLayoutIter *it=pango_layout_get_iter(layout);int ok=1;
 do {PangoLayoutRun *r=pango_layout_iter_get_run_readonly(it);if(r&&r->item&&r->item->analysis.font){
  PangoFontDescription *a=pango_font_describe(r->item->analysis.font);
  const char *f=pango_font_description_get_family(a);
  if(!f||g_ascii_strcasecmp(f,family))ok=0;
  pango_font_description_free(a);
 }}while(pango_layout_iter_next_run(it));
 pango_layout_iter_free(it);return ok;
}
static int lines_disjoint(PangoLayout *layout){
 PangoLayoutIter *it=pango_layout_get_iter(layout);int bottom=-1,ok=1,first=1;
 do{PangoRectangle ink;pango_layout_iter_get_line_extents(it,&ink,NULL);
  if(!first&&ink.y<=bottom)ok=0;
  bottom=ink.y+ink.height;first=0;
 }while(pango_layout_iter_next_line(it));
 pango_layout_iter_free(it);return ok;
}
static int fit(Role *r,PangoContext *ctx,const char *text,PangoWeight weight,int max,int min,int width,int height,int left,int tracking){
 r->layout=pango_layout_new(ctx);
 PangoFontDescription *d=pango_font_description_new();
 pango_font_description_set_family(d,r->family);pango_font_description_set_weight(d,weight);
 pango_layout_set_text(r->layout,text,-1);
 int lines=1;for(const char *p=text;*p;p++)if(*p=='\n')lines++;
 if(tracking){
  PangoAttrList *attrs=pango_attr_list_new();
  pango_attr_list_insert(attrs,pango_attr_letter_spacing_new(tracking*PANGO_SCALE));
  pango_layout_set_attributes(r->layout,attrs);pango_attr_list_unref(attrs);
 }
 int ok=0;
 for(int i=max;i>=min;i--){
  pango_font_description_set_absolute_size(d,i*PANGO_SCALE);pango_layout_set_font_description(r->layout,d);
  pango_layout_set_width(r->layout,-1);
  pango_layout_set_line_spacing(r->layout,lines>1?.82f:0);
  if(lines>1&&!lines_disjoint(r->layout))pango_layout_set_line_spacing(r->layout,0);
  PangoRectangle logical;pango_layout_get_pixel_extents(r->layout,&r->ink,&logical);
  if(pango_layout_get_unknown_glyphs_count(r->layout)||!family_ok(r->layout,r->family))break;
  if(r->ink.width>width||r->ink.height>height||r->ink.width<=0||r->ink.height<=0)continue;
  // A fixed measured width gives multiline primary text true line alignment.
  if(lines>1){
   pango_layout_set_width(r->layout,(logical.width+6)*PANGO_SCALE);
   pango_layout_set_alignment(r->layout,left?PANGO_ALIGN_LEFT:PANGO_ALIGN_CENTER);
  }
  pango_layout_get_pixel_extents(r->layout,&r->ink,&logical);
  if(pango_layout_get_line_count(r->layout)!=lines||r->ink.width>width||r->ink.height>height||!lines_disjoint(r->layout))continue;
  r->size=i;ok=1;break;
 }
 pango_font_description_free(d);return ok;
}
static void paint(Role *r,cairo_t *cr,const Theme *theme,double k,int primary,int meta){
 double x=r->x0-r->ink.x,y=r->y0-r->ink.y;
 cairo_move_to(cr,x,y);pango_cairo_update_layout(cr,r->layout);pango_cairo_layout_path(cr,r->layout);
 cairo_path_t *path=cairo_copy_path(cr);cairo_new_path(cr);
 // A restrained outline/shadow improves legibility without applying a movie-logo effect.
 cairo_save(cr);cairo_translate(cr,1.5*k,3*k);cairo_append_path(cr,path);cairo_set_source_rgba(cr,0,0,0,.52);cairo_fill(cr);cairo_restore(cr);
 cairo_append_path(cr,path);cairo_set_line_join(cr,CAIRO_LINE_JOIN_ROUND);cairo_set_line_width(cr,(primary?2.0:1.0)*k);
 cairo_set_source_rgba(cr,.025,.032,.035,.85);cairo_stroke_preserve(cr);
 if(primary){
  cairo_pattern_t *g=cairo_pattern_create_linear(0,r->y0,0,r->y0+r->ink.height);
  cairo_pattern_add_color_stop_rgb(g,0,theme->top[0],theme->top[1],theme->top[2]);
  cairo_pattern_add_color_stop_rgb(g,1,theme->bottom[0],theme->bottom[1],theme->bottom[2]);
  cairo_set_source(cr,g);cairo_fill(cr);cairo_pattern_destroy(g);
 }else{
  cairo_set_source_rgb(cr,meta?theme->accent[0]:.97,meta?theme->accent[1]:.97,meta?theme->accent[2]:.94);
  cairo_fill(cr);
 }
 cairo_path_destroy(path);
}
int main(int argc,char **argv){
 if(argc!=7)return 2; /* theme, alignment, width, height, fontdir, output. */
 const Theme *theme=NULL;for(size_t i=0;i<sizeof themes/sizeof *themes;i++)if(!strcmp(argv[1],themes[i].id))theme=&themes[i];
 int left=!strcmp(argv[2],"lower-left");
 if(!theme||(!left&&strcmp(argv[2],"center")))return 2;
 int w=atoi(argv[3]),h=atoi(argv[4]);if(!((w==720&&h==1280)||(w==1080&&h==1920)))return 2;
 char buf[4097];size_t n=fread(buf,1,sizeof buf,stdin);
 if(!n||n>=sizeof buf||ferror(stdin)||buf[n-1])return 2;
 char *a=buf,*b=memchr(a,0,n);if(!b||b==a)return 2;b++;
 char *c=memchr(b,0,n-(size_t)(b-buf));if(!c||c==b)return 2;c++;
 if(c>buf+n-1||memchr(c,0,n-(size_t)(c-buf))!=buf+n-1)return 2;
 if(!g_utf8_validate(a,-1,NULL)||!g_utf8_validate(b,-1,NULL)||!g_utf8_validate(c,-1,NULL))return 2;
 FcConfig *cfg=FcConfigCreate();if(!cfg||!FcConfigAppFontAddDir(cfg,(FcChar8*)argv[5])||!FcConfigBuildFonts(cfg)){if(cfg)FcConfigDestroy(cfg);return 2;}
 PangoFontMap *map=pango_cairo_font_map_new_for_font_type(CAIRO_FONT_TYPE_FT);
 if(!map||!PANGO_IS_FC_FONT_MAP(map)){if(map)g_object_unref(map);FcConfigDestroy(cfg);return 2;}
 pango_fc_font_map_set_config(PANGO_FC_FONT_MAP(map),cfg);FcConfigDestroy(cfg);
 PangoContext *ctx=pango_font_map_create_context(map);pango_context_set_language(ctx,pango_language_from_string("ml"));
 const double k=w/720.0;const int margin=(int)ceil(w*.11),right=(int)floor(w*(left?.78:.89))-1,top=(int)ceil(h*.18),bottom=(int)floor(h*.76)-1;
 const int pad=(int)ceil(6*k),gap=(int)ceil(18*k),metaGap=(int)ceil(14*k),avail=right-margin+1-2*pad;
 Role roles[3]={{.family="Noto Sans Malayalam",.id="metadata"},{.family=theme->family,.id="title"},{.family="Noto Sans Malayalam",.id="translation"}};
 int start=*c?0:1,rc=2;
 cairo_surface_t *sf=NULL;cairo_t *cr=NULL;
 if(!fit(&roles[1],ctx,a,theme->weight,(int)(110*k),(int)(64*k),avail,(int)(h*.26),left,0)){fprintf(stderr,"Primary fit failed.\n");goto done;}
 if(!fit(&roles[2],ctx,b,PANGO_WEIGHT_NORMAL,(int)fmin(38*k,roles[1].size*.52),(int)(25*k),avail,(int)(h*.08),left,(int)(1*k))){fprintf(stderr,"Translation fit failed.\n");goto done;}
 if(start==0&&!fit(&roles[0],ctx,c,PANGO_WEIGHT_BOLD,(int)fmin(23*k,roles[2].size*.76),(int)(17*k),avail,(int)(h*.05),left,(int)(2*k))){fprintf(stderr,"Metadata fit failed.\n");goto done;}
 int total=roles[1].ink.height+roles[2].ink.height+gap+(start==0?roles[0].ink.height+metaGap:0);
 if(total+2*pad>bottom-top+1)goto done;
 int y=left?bottom-pad-total:((top+bottom+1-total)/2);
 for(int i=start;i<3;i++){
  Role *r=&roles[i];r->x0=left?margin+pad:((margin+right+1-r->ink.width)/2);
  r->y0=y;r->y1=y+r->ink.height-1;r->x1=r->x0+r->ink.width-1;
  r->minx=w;r->miny=h;r->maxx=-1;r->maxy=-1;r->count=0;
  y+=r->ink.height+(i==0?metaGap:i==1?gap:0);
 }
 sf=cairo_image_surface_create(CAIRO_FORMAT_ARGB32,w,h);cr=cairo_create(sf);
 cairo_set_operator(cr,CAIRO_OPERATOR_CLEAR);cairo_paint(cr);cairo_set_operator(cr,CAIRO_OPERATOR_OVER);
 for(int i=start;i<3;i++)paint(&roles[i],cr,theme,k,i==1,i==0);
 cairo_surface_flush(sf);
 unsigned char *data=cairo_image_surface_get_data(sf);int stride=cairo_image_surface_get_stride(sf);
 int visible=0;
 for(int yy=0;yy<h;yy++)for(int xx=0;xx<w;xx++){
  uint32_t pixel;memcpy(&pixel,data+yy*stride+xx*4,4);
  if(!(pixel>>24))continue;
  if(xx<margin||xx>right||yy<top||yy>bottom){fprintf(stderr,"Outside safe region at %d %d.\n",xx,yy);goto done;}
  int band=-1;
  for(int i=start;i<3;i++)if(yy>=roles[i].y0-pad&&yy<=roles[i].y1+pad){if(band!=-1)goto done;band=i;}
  if(band<0){fprintf(stderr,"Outside role bands at %d %d.\n",xx,yy);goto done;}
  Role *r=&roles[band];r->count++;visible++;
  if(xx<r->minx)r->minx=xx;
  if(xx>r->maxx)r->maxx=xx;
  if(yy<r->miny)r->miny=yy;
  if(yy>r->maxy)r->maxy=yy;
 }
 if(visible>w*h*.35)goto done;
 for(int i=start;i<3;i++)if(!roles[i].count)goto done;
 if(cairo_status(cr)!=CAIRO_STATUS_SUCCESS||cairo_surface_write_to_png(sf,argv[6])!=CAIRO_STATUS_SUCCESS)goto done;
 printf("{\"width\":%d,\"height\":%d,\"safe\":{\"left\":%d,\"top\":%d,\"right\":%d,\"bottom\":%d},\"visiblePixels\":%d,\"roles\":[",w,h,margin,top,right,bottom,visible);
 for(int i=start;i<3;i++){
  const Role *r=&roles[i];printf("%s{\"role\":\"%s\",\"font\":\"%s\",\"fontSize\":%d,\"alpha\":{\"left\":%d,\"top\":%d,\"right\":%d,\"bottom\":%d},\"visiblePixels\":%d}",i==start?"":",",r->id,r->family,r->size,r->minx,r->miny,r->maxx,r->maxy,r->count);
 }
 printf("]}\n");rc=0;
done:
 if(rc)fprintf(stderr,"Lockup could not fit or contained unsupported glyphs. Shorten the affected role or choose another theme.\n");
 if(cr)cairo_destroy(cr);
 if(sf)cairo_surface_destroy(sf);
 for(int i=0;i<3;i++)if(roles[i].layout)g_object_unref(roles[i].layout);
 g_object_unref(ctx);g_object_unref(map);return rc;
}
