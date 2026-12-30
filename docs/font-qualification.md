# Font qualification and historical type research

A typeface in this library is a real Unicode font, not a decorative effect, a retitled weight, a movie logo, or a font downloaded from an aggregator with unverified redistribution rights. Keep the original family, author, copyright, RFNs, release status and exact font bytes. A related variant is labeled separately rather than counted as an independent family.

## Verified upstream candidates still unbundled

| Typeface | Official source | Status / reason not bundled |
|---|---|---|
| RIT Bahadur 1.0 | [Tagged archive](https://gitlab.com/rit-fonts/Bahadur/-/jobs/artifacts/1.0/download?job=build-tag) | OFL-1.1 verified; HarfBuzz returns glyph ID 0 for U+0D7F chillu K in Bold face. Pango fallback on one corpus line. Strong cinematic display candidate, not qualified for general use. |
| RIT Chingam 1.2.1 | [Tagged archive](https://gitlab.com/rit-fonts/chingam/-/jobs/artifacts/1.2.1/download?job=build-tag) | OFL-1.1 verified, exact notice retains RFN Karuna. HarfBuzz returns glyph ID 0 for U+0D60 vocalic RR. Pango fallback on one corpus line. |
| Raghu Malayalam Sans | [SMC catalog](https://smc.org.in/fonts/raghu/) | Official ZIP TTF embeds 2.2.0+20221109 and OFL; page says 2.2.1, ZIP only contains TTF and older [GitHub source license](https://github.com/smc/RaghuMalayalamSans/blob/master/LICENSE.txt) is GPL-2.0. Need the exact accompanying OFL notice before redistribution. |
| RIT Ezhuthu 1.4, Kutty 1.3.2, Sundar 2.2 | [RIT download catalog](https://rachana.org.in/downloads.html) | Tagged OFL notice checked; archive request rate limited, no binary qualification. |
| RIT Uroob 3.0, Keraleeyam 3.2.2 | [RIT download catalog](https://rachana.org.in/downloads.html) | Tagged OFL notice checked, actual current font release unavailable during rate-limited check. Do not substitute older, failed/unavailable SMC binaries. |
| Thaara, Lekha, Lasya, Ala, Keram, Indira (all 1.0) | [RIT collection](https://www.rachana.org.in/fonts.html) | Official competition designs; verify release artifacts, exact tagged rights and fonts. Thaara tagged license has RFN RIT Rachana (retain exact notice; confirm binary/source lineage). |
| RIT Meera New, RIT Rachana | [RIT collection](https://www.rachana.org.in/fonts.html) | Existing family lineage; update or document difference before counting as another family. |
| SMC Suruma | [SMC catalog](https://smc.org.in/fonts/suruma/) | OFL announced, unmaintained; defer until exact binary and modern shaping independently pass. |

A title-only path for the first two would need a separate, explicit capability boundary, a mandatory specimen-level no-fallback/missing-glyph gate, and distinct scope in machine-readable catalog and UI. Do not silently classify those as general caption-compatible fonts. A successful render of one supported word is not a general Unicode coverage pass. Respect upstream download rate limits.

## Heritage and forgotten type references

- [Rachana Institute's historical genesis](https://www.rachana.org.in/genesis.html) documents the modern revival of traditional Malayalam orthography. Rachana, Meera, Anjali Old Lipi, RIT Karuna, Panmana and TN Joy carry this tradition in contemporary licensed Unicode designs; they are not literal nineteenth-century scans.
- [Benjamin Bailey 1846 alphabet chart](https://commons.wikimedia.org/wiki/File:Malayalam_alphabet_transliteration_chart_-_Bailey_1846.jpg) and [1846 first dictionary](https://commons.wikimedia.org/wiki/File:Benjamin_Bailey_Malayalam-English_Dictionary-1846.pdf) identify public-domain historical print material. Use exact artifact provenance and rights; modern reprints can differ.
- [Tübingen University's Gundert archive](https://opendigi.ub.uni-tuebingen.de/digitue/southasia/gundert) contains printed books, lithographs and manuscripts. Specific items [Malayalam Grammar](https://opendigi.ub.uni-tuebingen.de/opendigi/CiXIV68a) and [One Thousand Malayalam Proverbs](https://opendigi.ub.uni-tuebingen.de/opendigi/CiXIV135) carry explicit public-domain statements. Historical scans can serve as design references, not ready-made Unicode fonts. No scans are bundled here.
- RIT Uroob and Keraleeyam are contemporary Unicode revivals associated with historical magazine and bold DTP lettering. The official [descriptions](https://www.rachana.org.in/fonts.html) identify lineage. Do not directly copy proprietary older ASCII typefaces.
- Film key-art and custom lettering need their own rights assessment, even when inspired by older typography. Do not copy or package a distinctive film logo as a general font. Commercial font collection websites may count effects, legacy ASCII mappings and weights as styles. Do not import unverified third-party binaries.

## Contribution template

A candidate contribution should record:

1. Original designer, family/version, independent family vs related variant, official source URL, immutable release artifact URL and resolved tag commit if available. Preserve source and exact original archive digest.
2. Explicit redistribution rights, complete unmodified upstream notice, RFN, archive path and SHA-256 of each exact TTF/OTF, embedded names, copyright, version, weight, encoding, cmap and GSUB/GPOS script metadata. No fabricated notices, weight aliases, conversion, or global install.
3. Native reproduction against `fonts/coverage-corpus.txt` for every supported weight at 32 px (720×1280) and 48 px (1080×1920), exact corpus SHA, missing glyph count, fallback, measured widths and safe-area fit. Explicitly log test failures and do not imply universal Unicode coverage.
4. Browser custom-font evidence, not a fallback screenshot: inspect actual platform font identity, variable axis range if relevant, native and browser preview. Visually inspect at both display sizes, and compare per-specimen orthography with a Malayalam reader before production use.
5. Catalog entry, all source/notice hashes, manifest, unit and native regression tests, package and static Pages build. Keep current presets unchanged until the new style passes an independent creative review.
