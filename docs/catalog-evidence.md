# Structured typography catalog and specimen evidence

The raw catalog is a declared inventory. It is not a global font-coverage certification.
Use structured discovery to shortlist fonts, then compare your exact text, at the same
font size and frame, with the native Pango checker. All work is offline.

## Query API

Import `queryTypography` and `normalizeCatalog` from `dist/catalog-query.js`
in the source checkout (after `npm run build`). These modules are separate from
the existing free-text catalog function so the existing CLI remains unchanged.

```js
import {queryTypography} from "./dist/catalog-query.js";
const styles=queryTypography({
  kind:"title", genre:"history", license:"OFL-1.1", weight:"bold"
});
```

Filters are ANDed, family/license/weight/kind match explicit normalized values,
and use/genre/query perform token matching over the matching metadata fields.
A genre filter applies to records with an explicit genre (cinematic titles), not
to fonts inferred to have a style. The returned entries join each title/caption
style to its family, declared license and license alternatives, source URLs,
font asset hashes and selected usable weights. No URL is fetched or evaluated.
Search ignores command/binary hashes and starts coverage as `unmeasured`. Invalid
or duplicate records, missing style references, unsupported weights and unsafe
asset paths fail closed.

## Submitted specimen comparison

```js
import { compareSpecimen } from "./dist/catalog-query.js";
const evidence=compareSpecimen("കേരളത്തിന്റെ ചരിത്രം",{
  family:"Noto Sans Malayalam",weight:"normal",profile:"1080x1920",fontSizePx:48
});
console.log(JSON.stringify(evidence,null,2));
```

Run `npm run build:shape` first with the documented Pango dependency.
Options may select family, license, declared use, query, weight, frame and a
uniform font size from 8–256 pixels. The input is bounded to 8 KiB and 12 plain
text lines; markup, controls and malformed Unicode are refused. Text is not
included in the returned report, sent externally or saved. Limit 24 candidate
families per request.

For each family the comparator checks that the packaged font directory includes
only declared font assets, validates all font SHA-256 digests, checks a plain
local license file and reports its observed SHA-256. This is **local file
integrity**, not an additional legal opinion or independent verification of
upstream license truth. Actual weight selection remains subject to the native
font engine. The Pango result reports widths, heights, missing glyphs, and
fallback line counts. Explicit coverage states apply **only to submitted text**:

- `supported-for-specimen`: no unknown glyph or fallback recorded.
- `unsupported-for-specimen`: missing glyph or fallback detected.
- `unmeasured`: integrity/native helper/bundled font unavailable.

`horizontalFit` is null on unmeasured evidence; otherwise true only if all
measured lines fit, with no missing glyphs or fallback. It is not a vertical
fit, timing, readability, shaping-appearance, or final video certification.
Native width measurements may vary across operating-system/library versions.

## References

- [Pango layout font description](https://docs.gtk.org/Pango/method.Layout.set_font_description.html)
- [Pango pixel/ink extents](https://docs.gtk.org/Pango/method.Layout.get_pixel_extents.html)
- [Pango unknown glyph count](https://docs.gtk.org/Pango/method.Layout.get_unknown_glyphs_count.html)
- [Unicode UAX #29 text segmentation](https://www.unicode.org/reports/tr29/)

## Verify

```sh
npm run build
node --test tests/catalog-query.test.mjs
npm run build:shape
node --test tests/catalog-evidence.integration.mjs
```
