/* SPDX-License-Identifier: MIT - original Pango/Cairo display-title renderer. */
#include <pango/pangocairo.h>
#include <pango/pangofc-fontmap.h>
#include <fontconfig/fontconfig.h>
#include <cairo.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

typedef struct { const char *id,*font; PangoWeight weight; double top[3],mid[3],bottom[3]; int depth,grain,outline; } Style;
static const Style styles[]={
 {"ember","Dyuthi",PANGO_WEIGHT_NORMAL,{1,.94,.68},{.97,.64,.20},{.76,.34,.09},8,1,3},
 {"noir","Anek Malayalam",PANGO_WEIGHT_BOLD,{.90,.99,1},{.56,.82,.91},{.32,.58,.69},5,1,2},
 {"heritage","Rachana",PANGO_WEIGHT_BOLD,{1,.99,.85},{.95,.83,.62},{.68,.46,.22},3,0,2},
 {"electric","Anek Malayalam",PANGO_WEIGHT_BOLD,{1,.84,.55},{.96,.27,.23},{.48,.06,.25},7,0,3},
 {"graphic","Baloo Chettan 2",PANGO_WEIGHT_BOLD,{1,.45,.39},{.99,.29,.22},{.93,.21,.18},1,0,2},
 {"ink","Chilanka",PANGO_WEIGHT_NORMAL,{1,.98,.93},{.97,.88,.78},{.76,.65,.55},1,0,1},
 {"monsoon","Gayathri",PANGO_WEIGHT_BOLD,{.91,1,.93},{.43,.78,.69},{.12,.39,.38},3,0,1},
 {"press","Meera",PANGO_WEIGHT_NORMAL,{.97,.96,.91},{.97,.96,.91},{.97,.96,.91},0,0,0},
 {"archive","AnjaliOldLipi",PANGO_WEIGHT_NORMAL,{.97,.89,.68},{.83,.67,.43},{.63,.42,.22},2,1,1},
 {"brush","Karumbi",PANGO_WEIGHT_NORMAL,{1,.55,.40},{.93,.29,.17},{.71,.13,.10},1,1,1}
};
static int family_ok(PangoLayout *layout,const char *family){
    PangoLayoutIter *iter=pango_layout_get_iter(layout);
    int ok=1;
    do {
        PangoLayoutRun *run=pango_layout_iter_get_run_readonly(iter);
        if(run&&run->item&&run->item->analysis.font){
            PangoFontDescription *actual=pango_font_describe(run->item->analysis.font);
            const char *f=pango_font_description_get_family(actual);
            if(!f||g_ascii_strcasecmp(f,family))ok=0;
            pango_font_description_free(actual);
        }
    }while(pango_layout_iter_next_run(iter));
    pango_layout_iter_free(iter);
    return ok;
}
static void fill_path(cairo_t *cr,cairo_path_t *path,double x,double y,double r,double g,double b,double a){
    cairo_save(cr); cairo_translate(cr,x,y);cairo_append_path(cr,path);
    cairo_set_source_rgba(cr,r,g,b,a);cairo_fill(cr);cairo_restore(cr);
}
int main(int argc,char **argv){
    if(argc!=6)return 2; /* style width height fontdir output */
    const Style *s=NULL;
    for(size_t i=0;i<sizeof styles/sizeof *styles;i++)if(!strcmp(styles[i].id,argv[1]))s=&styles[i];
    int w=atoi(argv[2]),h=atoi(argv[3]);
    if(!s||!((w==720&&h==1280)||(w==1080&&h==1920)))return 2;
    char text[2049];size_t n=fread(text,1,sizeof text,stdin);
    if(n==0||n>=sizeof text||ferror(stdin)||memchr(text,0,n)||!g_utf8_validate(text,(gssize)n,NULL))return 2;
    text[n]=0;
    FcConfig *cfg=FcConfigCreate();
    if(!cfg||!FcConfigAppFontAddDir(cfg,(const FcChar8*)argv[4])||!FcConfigBuildFonts(cfg)){if(cfg)FcConfigDestroy(cfg);return 2;}
    PangoFontMap *map=pango_cairo_font_map_new_for_font_type(CAIRO_FONT_TYPE_FT);
    if(!map||!PANGO_IS_FC_FONT_MAP(map)){if(map)g_object_unref(map);FcConfigDestroy(cfg);return 2;}
    pango_fc_font_map_set_config(PANGO_FC_FONT_MAP(map),cfg);FcConfigDestroy(cfg);
    PangoContext *ctx=pango_font_map_create_context(map);
    pango_context_set_language(ctx,pango_language_from_string("ml"));
    PangoLayout *layout=pango_layout_new(ctx);
    PangoFontDescription *desc=pango_font_description_new();
    pango_font_description_set_family(desc,s->font);
    pango_font_description_set_weight(desc,s->weight);
    pango_layout_set_alignment(layout,PANGO_ALIGN_CENTER);
    pango_layout_set_text(layout,text,(int)n);
    PangoRectangle ink,logical;
    int size,ok=0,limit=(int)(w*.78);
    for(size=(int)(w*.17);size>=(int)(w*.065);size-=2){
        pango_font_description_set_absolute_size(desc,(double)size*PANGO_SCALE);
        pango_layout_set_font_description(layout,desc);
        pango_layout_get_pixel_extents(layout,&ink,&logical);
        if(pango_layout_get_unknown_glyphs_count(layout)||!family_ok(layout,s->font))break;
        if(ink.width<=limit&&ink.height<=h*.40&&ink.width>0&&ink.height>0){ok=1;break;}
    }
    int rc=2;
    cairo_surface_t *surface=NULL;cairo_t *cr=NULL;cairo_path_t *path=NULL;cairo_pattern_t *gradient=NULL;
    if(!ok){fprintf(stderr,"Title does not fit or contains unsupported glyphs; shorten it or choose another style.\n");goto done;}
    surface=cairo_image_surface_create(CAIRO_FORMAT_ARGB32,w,h);
    cr=cairo_create(surface);
    cairo_set_operator(cr,CAIRO_OPERATOR_CLEAR);cairo_paint(cr);cairo_set_operator(cr,CAIRO_OPERATOR_OVER);
    double x=(w-ink.width)/2.0-ink.x,y=(h-ink.height)/2.0-ink.y;
    cairo_move_to(cr,x,y);pango_cairo_update_layout(cr,layout);pango_cairo_layout_path(cr,layout);
    path=cairo_copy_path(cr);cairo_new_path(cr);
    double k=w/720.0;
    /* Separate cast shadow, layered extrusion, outline, and face. No
       character shape is edited; all effects operate on shaped paths. */
    fill_path(cr,path,3*k,(s->depth+4)*k,0,0,0,.48);
    for(int i=s->depth;i>=1;i--)fill_path(cr,path,i*.65*k,i*k,s->bottom[0]*.40,s->bottom[1]*.40,s->bottom[2]*.40,1);
    cairo_append_path(cr,path);cairo_set_line_join(cr,CAIRO_LINE_JOIN_ROUND);
    cairo_set_source_rgba(cr,.015,.02,.025,.95);if(s->outline>0){cairo_set_line_width(cr,s->outline*2*k);cairo_stroke_preserve(cr);}
    gradient=cairo_pattern_create_linear(0,y+ink.y,0,y+ink.y+ink.height);
    cairo_pattern_add_color_stop_rgb(gradient,0,s->top[0],s->top[1],s->top[2]);
    cairo_pattern_add_color_stop_rgb(gradient,.43,s->mid[0],s->mid[1],s->mid[2]);
    cairo_pattern_add_color_stop_rgb(gradient,1,s->bottom[0],s->bottom[1],s->bottom[2]);
    cairo_set_source(cr,gradient);cairo_fill_preserve(cr);
    if(s->grain){
        cairo_save(cr);cairo_clip(cr);
        uint32_t state=0x8bfa47u;
        cairo_set_source_rgba(cr,.05,.025,.02,.22);
        for(int i=0;i<1100;i++){
            state=1664525u*state+1013904223u;double px=(w-ink.width)/2.0+(state%10000)/10000.0*ink.width;
            state=1664525u*state+1013904223u;double py=(h-ink.height)/2.0+(state%10000)/10000.0*ink.height;
            cairo_rectangle(cr,px,py,(i%3+1)*.45*k,(i%2+1)*.55*k);cairo_fill(cr);
        }
        cairo_restore(cr);
    }else cairo_new_path(cr);
    if(cairo_status(cr)==CAIRO_STATUS_SUCCESS&&cairo_surface_write_to_png(surface,argv[5])==CAIRO_STATUS_SUCCESS){printf("%d\n",size);rc=0;}
done:
    if(gradient)cairo_pattern_destroy(gradient);
    if(path)cairo_path_destroy(path);
    if(cr)cairo_destroy(cr);
    if(surface)cairo_surface_destroy(surface);
    pango_font_description_free(desc);g_object_unref(layout);g_object_unref(ctx);g_object_unref(map);
    return rc;
}
