/* SPDX-License-Identifier: MIT
 * Original Pango/Cairo adapter for a measured, transparent caption cue.
 * No user font paths, network or rendering defaults. Text is stdin. */
#include <pango/pangocairo.h>
#include <pango/pangofc-fontmap.h>
#include <fontconfig/fontconfig.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>

static int numeric(const char *s,int min,int max){
 char *end=NULL; errno=0; long v=strtol(s,&end,10);
 return errno||!s[0]||*end||v<min||v>max?-1:(int)v;
}
int main(int argc,char **argv){
 if(argc!=13||!argv[1][0]||(strcmp(argv[3],"normal")&&strcmp(argv[3],"bold")))return 2;
 int size=numeric(argv[2],1,256),w=numeric(argv[4],720,1080),h=numeric(argv[5],1280,1920),
  marginL=numeric(argv[6],0,500),marginR=numeric(argv[7],0,500),marginV=numeric(argv[8],0,1000),
  outline=numeric(argv[9],0,32),shadow=numeric(argv[10],0,32);
 if(size<1||!((w==720&&h==1280)||(w==1080&&h==1920))||marginL<0||marginR<0||marginV<0||outline<0||shadow<0||strlen(argv[11])!=6)return 2;
 for(const char *p=argv[11];*p;p++)if(!g_ascii_isxdigit(*p))return 2;
 unsigned rgb=(unsigned)strtoul(argv[11],NULL,16);
 char text[16385];size_t n=fread(text,1,sizeof(text)-1,stdin);
 if(!n||!feof(stdin)||ferror(stdin)||memchr(text,0,n)||!g_utf8_validate(text,n,NULL))return 2;
 text[n]=0;char *line2=strchr(text,'\n');
 if(line2){*line2++=0;if(!*line2||strchr(line2,'\n'))return 2;}
 if(!text[0])return 2;
 /* The wrapper uses the verified package root, not user inputs. */
 FcConfig *cfg=FcConfigCreate();const char *fontdir=getenv("MCK_OVERLAY_FONTDIR");
 if(!fontdir||!cfg||!FcConfigAppFontAddDir(cfg,(FcChar8*)fontdir)||!FcConfigBuildFonts(cfg))return 2;
 PangoFontMap *map=pango_cairo_font_map_new_for_font_type(CAIRO_FONT_TYPE_FT);
 if(!map||!PANGO_IS_FC_FONT_MAP(map))return 2;
 pango_fc_font_map_set_config(PANGO_FC_FONT_MAP(map),cfg);FcConfigDestroy(cfg);
 PangoContext *ctx=pango_font_map_create_context(map);
 pango_context_set_language(ctx,pango_language_from_string("ml"));
 PangoFontDescription *d=pango_font_description_new();
 pango_font_description_set_family(d,argv[1]);pango_font_description_set_absolute_size(d,size*PANGO_SCALE);
 pango_font_description_set_weight(d,!strcmp(argv[3],"bold")?PANGO_WEIGHT_BOLD:PANGO_WEIGHT_NORMAL);
 PangoLayout *layout[2]={NULL,NULL};PangoRectangle ink[2],logical[2];int count=line2?2:1,stack=0;
 int gap=MAX((size+7)/8,2*outline+shadow+2);
 for(int i=0;i<count;i++){
  layout[i]=pango_layout_new(ctx);pango_layout_set_font_description(layout[i],d);
  pango_layout_set_single_paragraph_mode(layout[i],TRUE);pango_layout_set_width(layout[i],-1);
  pango_layout_set_text(layout[i],i?line2:text,-1);
  pango_layout_get_pixel_extents(layout[i],&ink[i],&logical[i]);
  if(pango_layout_get_unknown_glyphs_count(layout[i])||!ink[i].width||!ink[i].height||ink[i].width+2*(outline+shadow)>w-marginL-marginR)return 3;
  PangoLayoutIter *it=pango_layout_get_iter(layout[i]);int fallback=0;
  do{PangoLayoutRun *r=pango_layout_iter_get_run_readonly(it);
   if(r&&r->item&&r->item->analysis.font){PangoFontDescription *actual=pango_font_describe(r->item->analysis.font);
    const char *family=pango_font_description_get_family(actual);if(!family||g_ascii_strcasecmp(family,argv[1]))fallback=1;pango_font_description_free(actual);}
  }while(pango_layout_iter_next_run(it));pango_layout_iter_free(it);if(fallback)return 4;
  stack+=ink[i].height;
 }
 stack+=(count-1)*gap;
 int top=h-marginV-outline-shadow-stack;if(top-outline<h*0.5)return 3;
 cairo_surface_t *s=cairo_image_surface_create(CAIRO_FORMAT_ARGB32,w,h);cairo_t *cr=cairo_create(s);
 cairo_set_operator(cr,CAIRO_OPERATOR_CLEAR);cairo_paint(cr);cairo_set_operator(cr,CAIRO_OPERATOR_OVER);
 for(int i=0;i<count;i++){
  double x=(marginL+w-marginR)/2.0-ink[i].x-ink[i].width/2.0,y=top-ink[i].y;
  if(shadow){cairo_move_to(cr,x+shadow,y+shadow);pango_cairo_layout_path(cr,layout[i]);cairo_set_source_rgba(cr,0,0,0,.65);cairo_fill(cr);}
  cairo_move_to(cr,x,y);pango_cairo_layout_path(cr,layout[i]);
  if(outline){cairo_set_line_width(cr,outline*2);cairo_set_line_join(cr,CAIRO_LINE_JOIN_ROUND);cairo_set_source_rgb(cr,0,0,0);cairo_stroke_preserve(cr);}
  cairo_set_source_rgb(cr,((rgb>>16)&255)/255.0,((rgb>>8)&255)/255.0,(rgb&255)/255.0);cairo_fill(cr);
  top+=ink[i].height+gap;
 }
 int result=cairo_surface_write_to_png(s,argv[12])==CAIRO_STATUS_SUCCESS?0:5;
 cairo_destroy(cr);cairo_surface_destroy(s);for(int i=0;i<count;i++)g_object_unref(layout[i]);pango_font_description_free(d);g_object_unref(ctx);g_object_unref(map);return result;
}
