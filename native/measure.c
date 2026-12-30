/* SPDX-License-Identifier: MIT
 * Original adapter to Pango (LGPL-2.1-or-later), not a copy of its source.
 * APIs: https://docs.gtk.org/Pango/method.Layout.get_pixel_extents.html
 * Protocol: UTF-8 newline-delimited lines on stdin; numeric TSV on stdout.
 */
#include <pango/pangocairo.h>
#include <pango/pangofc-fontmap.h>
#include <fontconfig/fontconfig.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>

int main(int argc, char **argv) {
    int clinic = argc == 6 && !strcmp(argv[5], "--clusters");
    if ((!clinic && argc != 5) || !argv[1][0] || (strcmp(argv[3], "normal") && strcmp(argv[3], "bold"))) return 2;
    char *end = NULL;
    errno = 0;
    long size = strtol(argv[2], &end, 10);
    if (errno || *end || size < 1 || size > 8192) return 2;
    /* For bundled families, a private Fontconfig map uses only the
       packaged fonts, never changing the user's global fonts. */
    PangoFontMap *map = NULL;
    FcConfig *config = NULL;
    if (argv[4][0]) {
        config = FcConfigCreate();
        if (!config || !FcConfigAppFontAddDir(config, (const FcChar8 *)argv[4]) ||
            !FcConfigBuildFonts(config)) { if(config) FcConfigDestroy(config); return 2; }
        map = pango_cairo_font_map_new_for_font_type(CAIRO_FONT_TYPE_FT);
        if (!map || !PANGO_IS_FC_FONT_MAP(map)) {
            if(map) g_object_unref(map);
            FcConfigDestroy(config); return 2;
        }
        pango_fc_font_map_set_config(PANGO_FC_FONT_MAP(map),config);
        FcConfigDestroy(config);
    } else {
        map = pango_cairo_font_map_get_default();
        g_object_ref(map);
    }
    PangoContext *context = pango_font_map_create_context(map);
    pango_context_set_language(context, pango_language_from_string("ml"));
    PangoFontDescription *desc = pango_font_description_new();
    pango_font_description_set_family(desc, argv[1]);
    pango_font_description_set_absolute_size(desc, (double)size * PANGO_SCALE);
    pango_font_description_set_weight(desc, !strcmp(argv[3], "bold") ? PANGO_WEIGHT_BOLD : PANGO_WEIGHT_NORMAL);
    PangoLayout *layout = pango_layout_new(context);
    pango_layout_set_font_description(layout, desc);
    pango_layout_set_single_paragraph_mode(layout, TRUE);
    pango_layout_set_width(layout, -1);
    char line[8194];
    int result = 0;
    unsigned rows = 0;
    while (fgets(line, sizeof line, stdin)) {
        size_t n = strlen(line);
        if (n < 2 || line[n-1] != '\n' || ++rows > 4096 ||
            !g_utf8_validate(line, (gssize)n-1, NULL)) { result = 2; break; }
        line[--n] = 0;
        pango_layout_set_text(layout, line, (int)n);
        PangoRectangle ink, logical;
        pango_layout_get_pixel_extents(layout, &ink, &logical);
        int fallback = 0;
        int min = MIN(ink.x, logical.x);
        int max = MAX(ink.x + ink.width, logical.x + logical.width);
        /* Keep the original 4-metric protocol unless the caller opts in. */
        if (clinic) printf("%d\t%d\t%d", max-min, logical.height, pango_layout_get_unknown_glyphs_count(layout));
        PangoLayoutIter *iter = pango_layout_get_iter(layout);
        do {
            PangoLayoutRun *run = pango_layout_iter_get_run_readonly(iter);
            if (run && run->item && run->item->analysis.font) {
                PangoFontDescription *actual = pango_font_describe(run->item->analysis.font);
                const char *family = pango_font_description_get_family(actual);
                int substituted = !family || g_ascii_strcasecmp(family, argv[1]);
                if (substituted) fallback = 1;
                if (clinic) {
                    /* Pango gives absolute UTF-8 byte offsets into layout text.
                       RTL cluster glyph ranges run backwards. */
                    PangoGlyphItemIter ci;
                    for (gboolean more = pango_glyph_item_iter_init_start(&ci, run, line); more;
                         more = pango_glyph_item_iter_next_cluster(&ci)) {
                        int unknown = 0;
                        int step = ci.start_glyph < ci.end_glyph ? 1 : -1;
                        for (int g = ci.start_glyph; g != ci.end_glyph; g += step)
                            if (run->glyphs->glyphs[g].glyph & PANGO_GLYPH_UNKNOWN_FLAG) unknown++;
                        if (substituted || unknown) {
                            printf("\t%d:%d:%d:%d:", ci.start_index, ci.end_index, unknown, substituted);
                            /* Family names encoded as hex, never raw caption text. */
                            if (family) for (const unsigned char *p=(const unsigned char *)family; *p; p++) printf("%02x", *p);
                        }
                    }
                }
                pango_font_description_free(actual);
            }
        } while (pango_layout_iter_next_run(iter));
        pango_layout_iter_free(iter);
        if (clinic) printf("\t%d\n", fallback);
        else printf("%d\t%d\t%d\t%d\n", max-min, logical.height,
                    pango_layout_get_unknown_glyphs_count(layout), fallback);
    }
    if (ferror(stdin) || ferror(stdout)) result = 2;
    pango_font_description_free(desc);
    g_object_unref(layout);
    g_object_unref(context);
    g_object_unref(map);
    return result;
}
