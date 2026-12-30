import type {ShapeReport} from "./shape.js";
export type FitScope = "exact-source-lines" | "ass-reflowed-lines";
export class CaptionFitError extends Error {
  readonly details;
  constructor(readonly report:ShapeReport, readonly scope:FitScope, readonly requestedSizePx:number){
    const glyphFailure=Boolean(report.missingGlyphs||report.fallbackLines);
    super(glyphFailure?"Missing or substituted caption glyphs; choose a qualified family and measure again":"Captions do not fit at the smallest supported size; choose another preset or explicitly approve revised line breaks");
    this.name="CaptionFitError";
    const offenders=report.lines.filter(line=>!line.fits);
    this.details={
      schemaVersion:1 as const,
      code:glyphFailure?"CAPTION_GLYPH_COVERAGE":"CAPTION_HORIZONTAL_OVERFLOW",
      scope, font:report.font, weight:report.weight, requestedSizePx,
      measuredSizePx:report.fontSizePx, usableWidthPx:report.usableWidthPx,
      overflowLines:report.overflow, missingGlyphLines:report.missingGlyphs,
      fallbackLines:report.fallbackLines, offendingLineCount:offenders.length,
      lines:offenders.slice(0,20).map(({cue,line,widthPx,unknownGlyphs,fallback})=>({cue,line,widthPx,unknownGlyphs,fallback})),
      linesTruncated:offenders.length>20,
      safeNextSteps:["Try another declared caption preset and re-measure identical source.","For horizontal overflow only, ask for approval before revising line breaks; preserve exact wording and cue timings.","Use a qualified family if glyphs are missing or substituted; never export fallback glyphs."],
      sourceChanged:false,artifactCreated:false,
    };
  }
}
