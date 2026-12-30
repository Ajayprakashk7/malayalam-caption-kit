/* SPDX-License-Identifier: MIT - original Pango/Cairo display-title renderer. */
#include <pango/pangocairo.h>
#include <pango/pangofc-fontmap.h>
#include <fontconfig/fontconfig.h>
#include <cairo.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

typedef struct { const char *id,*font; PangoWeight weight; double top[3],mid[3],bottom[3]; int depth,grain,outline; const char *variations; int treatment; } Style;
static const Style styles[]={
 {"ember","Dyuthi",PANGO_WEIGHT_NORMAL,{1,.95,.72},{.94,.79,.40},{.82,.60,.27},3,1,1,NULL,0},
 {"noir","Anek Malayalam",PANGO_WEIGHT_BOLD,{.92,.99,1},{.72,.87,.94},{.55,.73,.84},3,1,1,NULL,0},
 {"heritage","Rachana",PANGO_WEIGHT_BOLD,{1,.99,.88},{.96,.85,.65},{.83,.68,.43},2,0,1,NULL,0},
 {"electric","Anek Malayalam",PANGO_WEIGHT_BOLD,{1,.91,.70},{1,.67,.56},{.90,.49,.66},2,0,1,NULL,0},
 {"graphic","Baloo Chettan 2",PANGO_WEIGHT_BOLD,{1,.71,.60},{.99,.59,.48},{.96,.51,.40},0,0,1,NULL,0},
 {"ink","Chilanka",PANGO_WEIGHT_NORMAL,{1,.98,.93},{.97,.88,.78},{.76,.65,.55},1,0,1,NULL,0},
 {"monsoon","Gayathri",PANGO_WEIGHT_BOLD,{.94,1,.92},{.66,.89,.79},{.40,.75,.67},1,0,1,NULL,0},
 {"press","Meera",PANGO_WEIGHT_NORMAL,{.12,.17,.20},{.12,.17,.20},{.12,.17,.20},0,0,0,NULL,0},
 {"archive","AnjaliOldLipi",PANGO_WEIGHT_NORMAL,{.99,.94,.81},{.93,.79,.58},{.81,.65,.41},1,1,1,NULL,0},
 {"brush","Karumbi",PANGO_WEIGHT_NORMAL,{1,.79,.64},{.99,.61,.45},{.92,.48,.33},0,0,1,NULL,0},
 {"kinetic","Nupuram",PANGO_WEIGHT_BOLD,{.97,.99,.91},{.97,.99,.91},{.97,.99,.91},0,0,0,"wght=850,wdth=85,slnt=-10,SOFT=0",1},
 {"etched","Nupuram Calligraphy",PANGO_WEIGHT_BOLD,{.94,.91,.80},{.94,.91,.80},{.94,.91,.80},0,0,0,"wght=700",2},
 {"risograph","Malini",PANGO_WEIGHT_BOLD,{.95,.92,.65},{.95,.92,.65},{.95,.92,.65},0,0,0,"wght=800,wdth=110,opsz=48",3},
 {"lumen","Noto Serif Malayalam",PANGO_WEIGHT_BOLD,{.97,.97,.94},{.97,.97,.94},{.97,.97,.94},0,0,0,NULL,4},
 {"rit-ala","RIT Ala",PANGO_WEIGHT_NORMAL,{0.99,0.95,0.97},{0.92,0.78,0.89},{0.78,0.59,0.76},0,0,1,NULL,0},
 {"rit-keram","RIT Keram",PANGO_WEIGHT_BOLD,{0.99,0.98,0.91},{0.94,0.86,0.65},{0.34,0.42,0.24},0,0,0,NULL,2},
 {"rit-lasya","RIT Lasya",PANGO_WEIGHT_NORMAL,{0.97,0.99,0.91},{0.97,0.99,0.91},{0.97,0.99,0.91},0,0,0,NULL,5},
 {"rit-indira","RIT Indira",PANGO_WEIGHT_BOLD,{0.95,0.92,0.65},{0.95,0.92,0.65},{0.95,0.92,0.65},0,0,0,NULL,6},
 {"rit-thaara","RIT Thaara",PANGO_WEIGHT_NORMAL,{0.97,0.97,0.94},{0.97,0.97,0.94},{0.97,0.97,0.94},0,0,0,NULL,4},
 {"rit-lekha","RIT Lekha",PANGO_WEIGHT_NORMAL,{0.26,0.14,0.20},{0.26,0.14,0.20},{0.26,0.14,0.20},0,0,0,NULL,0},
 {"rit-ezhuthu","RIT Ezhuthu",PANGO_WEIGHT_NORMAL,{0.94,0.96,1},{0.76,0.84,0.98},{0.59,0.68,0.91},0,0,1,NULL,0},
 {"rit-kutty","RIT Kutty",PANGO_WEIGHT_BOLD,{1,0.83,0.65},{0.99,0.62,0.43},{0.90,0.48,0.30},1,0,1,NULL,0},
 {"rit-sundar","RIT Sundar",PANGO_WEIGHT_BOLD,{0.94,1,0.92},{0.61,0.91,0.70},{0.35,0.67,0.48},5,0,2,NULL,0},
 {"rit-uroob","RIT Uroob",PANGO_WEIGHT_BOLD,{0.98,0.99,1},{0.8,0.89,0.96},{0.62,0.75,0.88},9,0,2,NULL,0},
 {"rit-keraleeyam","RIT Keraleeyam",PANGO_WEIGHT_BOLD,{1,0.94,0.78},{0.96,0.80,0.54},{0.86,0.65,0.36},1,1,1,NULL,0}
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
/* Original art-direction modes. No film lettering is traced, re-cut or
   individually transformed; effects are on the shaped Unicode path only. */
static void face(cairo_t *cr,cairo_path_t *path,double k,double r,double g,double b,double outline){
    cairo_append_path(cr,path);cairo_set_line_join(cr,CAIRO_LINE_JOIN_ROUND);
    if(outline>0){cairo_set_source_rgba(cr,.025,.035,.055,.96);cairo_set_line_width(cr,outline*k);cairo_stroke_preserve(cr);}
    cairo_set_source_rgb(cr,r,g,b);cairo_fill(cr);
}
static void artwork(cairo_t *cr,cairo_path_t *path,int mode,double x,double y,double w,double h,double k){
    if(mode==1){
        /* Registration offsets reinforce the font's actual slanted/condensed axes.
           Entire glyphs stay intact; no destructive diagonal slash. */
        fill_path(cr,path,-3*k,1*k,.19,.58,.58,1);
        fill_path(cr,path,4*k,2*k,.86,.36,.27,1);
        face(cr,path,k,.98,.97,.90,1.0);
    }else if(mode==2){
        /* Raised/recessed line language inspired by print engraving, not flames.
           Hatch stays inside ink; rim is two opposing contour offsets. */
        cairo_append_path(cr,path);cairo_set_line_join(cr,CAIRO_LINE_JOIN_ROUND);
        cairo_set_line_width(cr,5.5*k);cairo_set_source_rgb(cr,.24,.22,.20);cairo_stroke(cr);
        fill_path(cr,path,-1.4*k,-1.6*k,.86,.79,.64,1);
        face(cr,path,k,.96,.91,.79,1.6);
        cairo_save(cr);cairo_append_path(cr,path);cairo_clip(cr);
        cairo_set_source_rgba(cr,.33,.27,.22,.42);cairo_set_line_width(cr,.9*k);
        for(double i=-h;i<w;i+=6*k){cairo_move_to(cr,x+i,y+h);cairo_line_to(cr,x+i+h,y);}
        cairo_stroke(cr);
        cairo_set_source_rgba(cr,.12,.13,.14,.25);cairo_set_line_width(cr,.7*k);
        for(double i=0;i<w+h;i+=12*k){cairo_move_to(cr,x+i,y);cairo_line_to(cr,x+i-h,y+h);}
        cairo_stroke(cr);cairo_restore(cr);
    }else if(mode==3){
        /* Original printed-paper label: bounded opaque ink strip surrounded
           by transparent frame. Structured dot screen is confined inside the
           type, leaving Malayalam counters and letter joins intact. */
        cairo_set_source_rgb(cr,.99,.91,.64);
        cairo_rectangle(cr,x-12*k,y-10*k,w+24*k,h+20*k);cairo_fill(cr);
        cairo_set_source_rgb(cr,.83,.22,.30);
        cairo_rectangle(cr,x-12*k,y+h+7*k,w+24*k,2*k);cairo_fill(cr);
        fill_path(cr,path,1.2*k,1.2*k,.82,.36,.39,.7);
        face(cr,path,k,.075,.12,.25,0);
        cairo_save(cr);cairo_append_path(cr,path);cairo_clip(cr);
        cairo_set_source_rgba(cr,.99,.91,.64,.18);
        for(double yy=y+h*.55;yy<y+h;yy+=5*k)for(double xx=x;xx<x+w;xx+=5*k){
            double radius=k*(.4+.55*(yy-(y+h*.55))/(h*.45));
            cairo_new_sub_path(cr);cairo_arc(cr,xx,yy,radius,0,6.283185307179586);
        }
        cairo_fill(cr);cairo_restore(cr);
    }else if(mode==4){
        /* Quiet monochrome: stable open letterforms, two offset registration rules
           framing only the title's own ink width, not a simulated movie wordmark. */
        face(cr,path,k,.97,.97,.94,1.4);
        cairo_set_source_rgba(cr,.97,.97,.94,.88);cairo_set_line_width(cr,1.4*k);
        cairo_move_to(cr,x,y-16*k);cairo_line_to(cr,x+w*.22,y-16*k);
        cairo_move_to(cr,x+w*.78,y+h+16*k);cairo_line_to(cr,x+w,y+h+16*k);
        cairo_stroke(cr);
    }else if(mode==5){
        /* Thin Lasya lettering: a restrained copper offset supports the
           intact pale face, without a competing multicolour duplicate. */
        fill_path(cr,path,2.5*k,2.0*k,.72,.38,.23,.85);
        face(cr,path,k,.99,.91,.76,1.5);
    }else if(mode==6){
        /* Indira: original editorial print strip, solid ink and a small
           vertical rule. Flat negative space makes it suitable for busy shots. */
        cairo_set_source_rgb(cr,.99,.91,.64);
        cairo_rectangle(cr,x-21*k,y-12*k,w+34*k,h+24*k);cairo_fill(cr);
        cairo_set_source_rgb(cr,.33,.37,.33);
        cairo_rectangle(cr,x-15*k,y-4*k,2*k,h+8*k);cairo_fill(cr);
        face(cr,path,k,.13,.19,.19,0);
    }
}
static int original_bounds_ok(cairo_surface_t *surface,int w,int h){
    if(cairo_surface_status(surface)!=CAIRO_STATUS_SUCCESS)return 0;
    cairo_surface_flush(surface);unsigned char *data=cairo_image_surface_get_data(surface);
    int stride=cairo_image_surface_get_stride(surface),visible=0;
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
        uint32_t pixel;memcpy(&pixel,data+y*stride+x*4,4);
        if(!(pixel>>24))continue;
        if(x<w*.075||x>=w*.925||y<h*.265||y>=h*.735)return 0;
        visible++;
    }
    return visible>0&&visible<w*h*.35;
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
    if(s->variations)pango_font_description_set_variations(desc,s->variations);
    pango_layout_set_alignment(layout,PANGO_ALIGN_CENTER);
    pango_layout_set_text(layout,text,(int)n);
    PangoRectangle ink,logical;
    int size,ok=0,limit=(int)(w*.78), measured_size=0, unknown=0, fallback=0;
    int height_limit=(int)(h*.40);
    for(size=(int)(w*.17);size>=(int)(w*.065);size-=2){
        pango_font_description_set_absolute_size(desc,(double)size*PANGO_SCALE);
        pango_layout_set_font_description(layout,desc);
        pango_layout_get_pixel_extents(layout,&ink,&logical);
        measured_size=size;unknown=pango_layout_get_unknown_glyphs_count(layout);fallback=!family_ok(layout,s->font);
        if(unknown||fallback)break;
        if(ink.width<=limit&&ink.height<=h*.40&&ink.width>0&&ink.height>0){ok=1;break;}
    }
    int rc=2;
    cairo_surface_t *surface=NULL;cairo_t *cr=NULL;cairo_path_t *path=NULL;cairo_pattern_t *gradient=NULL;
    if(!ok){
        const char *reason=(unknown||fallback)?"GLYPH":(ink.width<=0||ink.height<=0)?"EMPTY_INK":"FIT";
        fprintf(stderr,"MCK_TITLE_DIAGNOSTIC\t%s\t%d\t%d\t%d\t%d\t%d\t%d\t%d\n",reason,measured_size,ink.width,ink.height,limit,height_limit,unknown,fallback);
        goto done;
    }
    surface=cairo_image_surface_create(CAIRO_FORMAT_ARGB32,w,h);
    cr=cairo_create(surface);
    cairo_set_operator(cr,CAIRO_OPERATOR_CLEAR);cairo_paint(cr);cairo_set_operator(cr,CAIRO_OPERATOR_OVER);
    double x=(w-ink.width)/2.0-ink.x,y=(h-ink.height)/2.0-ink.y;
    cairo_move_to(cr,x,y);pango_cairo_update_layout(cr,layout);pango_cairo_layout_path(cr,layout);
    path=cairo_copy_path(cr);cairo_new_path(cr);
    double k=w/720.0;
    if(s->treatment){
        artwork(cr,path,s->treatment,x+ink.x,y+ink.y,ink.width,ink.height,k);
        if(!original_bounds_ok(surface,w,h)){fprintf(stderr,"MCK_TITLE_DIAGNOSTIC\tART_BOUNDS\t%d\t%d\t%d\t%d\t%d\t%d\t%d\n",measured_size,ink.width,ink.height,limit,height_limit,unknown,fallback);goto done;}
    }else{
    /* Separate cast shadow, layered extrusion, outline, and face. No
       character shape is edited; all effects operate on shaped paths. */
    if(strcmp(s->id,"press")&&strcmp(s->id,"rit-lekha"))fill_path(cr,path,3*k,(s->depth+4)*k,0,0,0,.48);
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
    }
    if(cairo_status(cr)==CAIRO_STATUS_SUCCESS&&cairo_surface_write_to_png(surface,argv[5])==CAIRO_STATUS_SUCCESS){printf("%d\n",size);rc=0;}
done:
    if(gradient)cairo_pattern_destroy(gradient);
    if(path)cairo_path_destroy(path);
    if(cr)cairo_destroy(cr);
    if(surface)cairo_surface_destroy(surface);
    pango_font_description_free(desc);g_object_unref(layout);g_object_unref(ctx);g_object_unref(map);
    return rc;
}
