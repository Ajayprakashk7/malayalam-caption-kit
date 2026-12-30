# Bundled Malayalam fonts

These are **unmodified** font binaries from the Google Fonts repository and Swathanthra Malayalam Computing upstream repositories,
distributed under the SIL Open Font License 1.1. Their authors retain
copyright and all license notices. The filenames of variable fonts have
been simplified; the binary content is unchanged. No font is installed
system-wide by this project.

| Family / file | Upstream Git blob SHA-1 | License |
| --- | --- | --- |
| [Noto Sans Malayalam](https://github.com/google/fonts/tree/main/ofl/notosansmalayalam) / NotoSansMalayalam-variable.ttf | `3a9a05e57c1567114386422a987280f4ff10f6fd` | [Noto OFL](licenses/Noto-OFL.txt) |
| [Noto Serif Malayalam](https://github.com/google/fonts/tree/main/ofl/notoserifmalayalam) / NotoSerifMalayalam-variable.ttf | `c189b5c6250fd15444b775bca2e6bb37dc93461c` | [Noto OFL](licenses/Noto-OFL.txt) |
| [Anek Malayalam](https://github.com/google/fonts/tree/main/ofl/anekmalayalam) / AnekMalayalam-variable.ttf | `1e1538f80afa3852805704081ba8a773e4ff976f` | [Anek OFL](licenses/Anek-OFL.txt) |
| [Manjari Bold](https://github.com/google/fonts/tree/main/ofl/manjari) / Manjari-Bold.ttf | `b61ab237312fd3e9753cb80ceb090bba8ddf793a` | [Manjari OFL](licenses/Manjari-OFL.txt) |
| Manjari Regular / Manjari-Regular.ttf | `f91af96ce1928cee89c07f28017a7978bdd7cb20` | [Manjari OFL](licenses/Manjari-OFL.txt) |

| [Dyuthi](https://github.com/smc/Dyuthi) / Dyuthi.ttf | `c26b87e3ef758465dc1a9b2f4e2c4108ab78be47` | [Upstream dual license, OFL option](licenses/Dyuthi-LICENSE.txt) |
| [Rachana Bold](https://github.com/smc/Rachana) / Rachana-Bold.ttf | `25fb15d6cdfa3e717ebbd952cc3a8690843ed2e9` | [Upstream dual license, OFL option](licenses/Rachana-LICENSE.txt) |
| Rachana Regular / Rachana-Regular.ttf | `f15a1eeaf2cf5b923c9315cc827574ff1e1f7f20` | [Rachana license](licenses/Rachana-LICENSE.txt) |
| [Chilanka](https://github.com/google/fonts/tree/main/ofl/chilanka) / Chilanka-Regular.ttf | `a69b0d9e312765843ff4f36d6864afff9efb3bde` | [Chilanka OFL](licenses/Chilanka-OFL.txt) |
| [Baloo Chettan 2](https://github.com/google/fonts/tree/main/ofl/baloochettan2) / BalooChettan2-variable.ttf | `4b483cc0701374d652a85df9f4af392ad42dde27` | [Baloo OFL](licenses/Baloo-OFL.txt) |

The binaries and full licenses in the table above were checked against upstream Git blob
identities and [SHA-256 manifest](SHA256SUMS.txt). The optional Pango
preflight uses a private font map containing bundled fonts; external
font families still use the system font map. The ASS file names its
family and does not embed font binaries. Pass the fonts directory to a
compatible renderer or install the fonts yourself if desired.

## Official SMC release expansion (2026-12-30)

The collection now includes 12 distinct Malayalam font families in 15 TTF
files. The four additional families below are **the unmodified published TTF
downloads on the SMC website**, not reconstructed glyphs or older source-tree
font binaries. Their embedded copyright, name, version and Open Font License
metadata are preserved. Full binary SHA-256 digests and license SHA-256 digests
are in [the manifest](SHA256SUMS.txt) and [the machine-readable catalog](../catalog.json).

| Family (embedded version) | Official TTF download(s) | Complete upstream license |
| --- | --- | --- |
| Gayathri (1.300) | [Regular](https://smc.org.in/downloads/fonts/gayathri/Gayathri-Regular.ttf), [Bold](https://smc.org.in/downloads/fonts/gayathri/Gayathri-Bold.ttf) | [OFL.txt](licenses/Gayathri-OFL.txt), from the [2023 official release ZIP](https://smc.org.in/downloads/fonts/gayathri/gayathri.zip) |
| Meera (7.0.0+20221109) | [Regular](https://smc.org.in/downloads/fonts/meera/Meera-Regular.ttf) | [Meera-LICENSE.txt](licenses/Meera-LICENSE.txt), [pinned upstream full dual license](https://gitlab.com/smc/fonts/meera/-/blob/aebe37081332d93e02a83a8649120401967fc379/LICENSE.txt); OFL 1.1 option selected |
| AnjaliOldLipi (7.1.0+20221109) | [Regular](https://smc.org.in/downloads/fonts/anjalioldlipi/AnjaliOldLipi-Regular.ttf) | [AnjaliOldLipi-LICENSE.txt](licenses/AnjaliOldLipi-LICENSE.txt), [pinned upstream OFL 1.1](https://gitlab.com/smc/fonts/anjalioldlipi/-/blob/924e6bafca7c636869d2d6163f74ac945cff8e1f/LICENSE.txt) |
| Karumbi (1.1.0+20221109) | [Regular](https://smc.org.in/downloads/fonts/karumbi/Karumbi-Regular.ttf) | [Karumbi-LICENSE.txt](licenses/Karumbi-LICENSE.txt), [pinned upstream OFL 1.1](https://gitlab.com/smc/fonts/karumbi/-/blob/3fd416e6aa0f55a1db00d2c973f04943a398e67f/LICENSE.txt) |

Meera, AnjaliOldLipi and Karumbi direct-download TTF bytes also matched the
TTFs inside their respective official SMC ZIPs byte-for-byte. The two Gayathri
direct TTF downloads were independently retrieved twice and matched; its
official ZIP provides OTF variants plus the applicable full OFL license,
so the OTF files were not substituted for the TTFs. Only the Regular and Bold
Gayathri styles supported by the current native tool are bundled.

Meera's full upstream license provides OFL 1.1 or GPL-3.0-or-later with a font
exception; this distribution uses OFL 1.1. The preserved embedded copyrights
add the 2017 contribution relative to the upstream text's 2016 date; neither
notice is altered. AnjaliOldLipi and Karumbi retain the Reserved Font Names
present in their binary metadata. The other fonts' existing licenses and
credits are unchanged.

### Bounded shaping qualification

[coverage-corpus.txt](coverage-corpus.txt) has 46 explicitly listed Malayalam
test lines, including words, standalone encoded chillus, conjuncts, a ZWNJ
example, and vowel signs. It is a regression corpus, not a claim of complete
Unicode character coverage. With the private Pango/Fontconfig map on macOS,
each of the five new weight variants shaped all 46 lines at each of 32 and
48 px: 460 measured lines total; zero unknown glyphs, zero fallback runs.
An independent run inspecting the actual Pango font descriptions and Fontconfig
file paths resolved precisely the bundled Regular (400) or Bold (700) file
for each test line at each size.

| Bundled family/weight | Largest shaped width at 32 px | Largest shaped width at 48 px |
| --- | ---: | ---: |
| Gayathri Regular | 486 px | 732 px |
| Gayathri Bold | 501 px | 749 px |
| Meera Regular | 443 px | 663 px |
| AnjaliOldLipi Regular | 496 px | 742 px |
| Karumbi Regular | 322 px | 484 px |

Run `npm run build:shape && npm run test:shape` to reproduce the regression
on the actual local Pango installation. Font metrics can differ by platform;
the tests require positive measured extents, the bundled family, no fallback or
missing glyph, and fit for this corpus at both 720×1280 and 1080×1920. The original
caption/title presets remain unchanged; these additional families can be explored
through the catalog, previewed in the studio, and used through the existing
explicit `--font` flag in the local renderer. Visual/aesthetic inspection and
final render QC remain necessary for production.

## Variable and browser-color extension

Three additional SMC families are bundled as exact upstream TTF downloads, not generated derivatives: [Malini](https://smc.org.in/fonts/malini/), [Nupuram](https://smc.org.in/fonts/nupuram/) and [Nupuram Calligraphy](https://smc.org.in/fonts/nupuram-calligraphy/). Their catalog records include byte-level digests, full OFL 1.1 licenses, and actual fvar ranges. The native preflight passed the project's bounded 46-line corpus for each at 32 px and 48 px, normal and bold, with zero fallback or unknown glyphs. Native helpers expose only normal/bold, not arbitrary variation settings today.

The separate `browser-fonts/` directory and `browser_only_fonts` catalog field contain SMC's [Nupuram Color](https://smc.org.in/fonts/nupuram-color/) and [Nupuram Arrows Color](https://smc.org.in/fonts/nupuram-arrows/) official WOFF2 color files. Both retain OFL notices. They are **not** native bundled families or eligible for native title rendering; the current outline-path implementation removes COLR paint. Browser-only renderer integration is separate and must honor these flags.

See [variable-font research](../docs/variable-font-research.md) for limitations, verified rendering observations and scope.

## Rachana Institute of Typography expansion

Three distinct native families add original traditional display, serif and press-style lettering.
Only the exact upstream TTF binaries for supported weights are bundled; no conversions, renamed faces, synthetic bold or global installations. Full original license notices are retained. The source tag and archive SHA-256 identify the release; tag commit SHA was not independently resolved.

| Family / version | Official artifact | Reserved Font Name (exact upstream notice) | License | Archive SHA-256 |
| --- | --- | --- | --- | --- |
| RIT Karuna 1.2.2 | [karuna tagged artifact](https://gitlab.com/rit-fonts/karuna/-/jobs/artifacts/1.2.2/download?job=build-tag) | Karuna | [RIT-karuna-OFL.txt](licenses/RIT-karuna-OFL.txt) | `d02669d29220de523373fcb4ce6c627cabd85081a2e75ad7abe075e5ee23594e` |
| RIT Panmana 1.4.3 | [Panmana tagged artifact](https://gitlab.com/rit-fonts/Panmana/-/jobs/artifacts/1.4.3/download?job=build-tag) | Panmana | [RIT-Panmana-OFL.txt](licenses/RIT-Panmana-OFL.txt) | `71f68c8da8bfb3d7c6a3f28f7768711b374aeca0e546642310bff362d5ae3258` |
| RIT TN Joy 1.5 | [tnjoy tagged artifact](https://gitlab.com/rit-fonts/tnjoy/-/jobs/artifacts/1.5/download?job=build-tag) | TN Joy | [RIT-tnjoy-OFL.txt](licenses/RIT-tnjoy-OFL.txt) | `3a5a9b7290136d32631c468a296978c564c663febda5d74dba6de8ed8ed3430b` |

RIT TN Joy Extra Bold (800) is not bundled because the native interface selects normal or bold only. Bahadur and Chingam remain unbundled research candidates: each reported fallback on one line of the existing 46-line corpus. Independent `hb-shape --no-glyph-names` confirms Bahadur Bold lacks chillu K (U+0D7F) and Chingam Regular lacks vocalic RR (U+0D60), each represented by glyph ID 0. The archive licenses permit unchanged redistribution, but that does not certify shaping.

The qualified native variants measured all 46 corpus lines at 32 and 48 px, no missing glyphs or fallback. RIT Karuna Bold max widths 282/428 px; RIT Panmana Regular 399/597 px; RIT TN Joy Regular 337/503 px and Bold 347/520 px. These are local Pango measurements, not universal coverage or film-title quality certification.

## Cocolata variable handwriting

[SMC Cocolata v0.108](https://smc.org.in/fonts/cocolata/) by Santhosh Thottingal is bundled from the official [release ZIP](https://smc.org.in/downloads/fonts/cocolata/Cocolata.zip), archive SHA-256 `3987c9326ea6a6e4314aa53e9cf77f7ad39f8b2c6b95313c0afa933b0b0b44b2`. The TTF is byte-for-byte unchanged, and [OFL.txt](licenses/Cocolata-OFL.txt) is complete and unmodified. The archive notice says 2025; the binary copyright says 2026. Both are preserved. No Reserved Font Name is listed in the copyright header. The embedded variable `wght` range is 100–900, default 400. Bounded Pango corpus (46 lines at 32/48 px) passed both normal and bold without unknown glyph or fallback, largest widths 488/731 and 505/754 px. Native supports only normal/bold. Static studio Chromium independently loaded the actual custom Cocolata typeface and measured changed specimen width from wght=400 to wght=900.

Raghu Malayalam Sans remains a candidate: the official release archive contains the TTF only, not a license notice; its embedded version is 2.2.0+20221109 vs the catalog page 2.2.1, and the older public GitHub source license is GPL-2.0 only. The binary advertises OFL 1.1 and passes the bounded Pango corpus, but the exact corresponding OFL notice is not verified here. It is not bundled.

## Nupuram Dots (related beta variant)

[SMC Nupuram Dots 1.000-beta.2](https://smc.org.in/fonts/nupuram-dots/) is included as a related dotted display variant, not counted as an independent design family. The upstream static TTF has its actual family name Nupuram Dots and embedded version 1.000. Its [official release archive](https://smc.org.in/downloads/fonts/nupuram/Nupuram-Dots.zip) SHA-256 is `9673624cb4c2f1341d961ccc558bf62692508ad7dde806bef8b0a55428bdb6f7`; the original OFL file is byte-for-byte identical to the already bundled [Nupuram OFL](licenses/Nupuram-OFL.txt), and therefore shared with no notice changes. Embedded copyright says 2024, license header 2023; both preserved. This is a normal-weight, dotted outline (not COLR paint) suitable for display experiments; it is not a general caption recommendation. Pango measured each of 46 corpus lines at 32 and 48 px without fallback or missing glyph, maximum 570/861 px. A static Chromium preview verified the actual custom font, normal-only selection, and visible dotted glyph geometry. This is a beta font and production visual review remains necessary.

For future candidates and contribution checks, see the [qualification guide](../docs/font-qualification.md).

## Expanded RIT type collection (official tagged releases)

Eleven distinct RIT families and two related revisions are redistributed as
fourteen unmodified TTF binaries under the original complete SIL OFL 1.1
notices. No source font is modified or installed globally. Each official
source/artifact URL, release tag, embedded face version, font hash, license
hash, archive hash and actual bounded corpus result are recorded in
[catalog.json](../catalog.json) and
[qualification evidence](../docs/rit-expansion-evidence.json).

| Font | Official release | Native scope |
|---|---|---|
| RIT Ala | [1.0](https://gitlab.com/rit-fonts/Ala/-/jobs/artifacts/1.0/download?job=build-tag) | Display-only; rare fallback |
| RIT Keram | [1.0](https://gitlab.com/rit-fonts/Keram/-/jobs/artifacts/1.0/download?job=build-tag) | Display-only; rare fallback |
| RIT Lasya | [1.0](https://gitlab.com/rit-fonts/Lasya/-/jobs/artifacts/1.0/download?job=build-tag) | Display-only; two rare fallback lines |
| RIT Indira | [1.0](https://gitlab.com/rit-fonts/Indira/-/jobs/artifacts/1.0/download?job=build-tag) | Display-only; rare fallback; embedded version 0.9 |
| RIT Thaara | [1.0](https://gitlab.com/rit-fonts/Thaara/-/jobs/artifacts/1.0/download?job=build-tag) | 46-case corpus qualified |
| RIT Lekha | [1.0](https://gitlab.com/rit-fonts/Lekha/-/jobs/artifacts/1.0/download?job=build-tag) | Display-only in this release; rare fallback |
| RIT Ezhuthu | [1.4](https://gitlab.com/rit-fonts/ezhuthu/-/jobs/artifacts/1.4/download?job=build-tag) | 46-case corpus qualified |
| RIT Kutty | [1.3.2](https://gitlab.com/rit-fonts/Kutty/-/jobs/artifacts/1.3.2/download?job=build-tag) | 46-case corpus qualified |
| RIT Sundar | [2.2](https://gitlab.com/rit-fonts/Sundar/-/jobs/artifacts/2.2/download?job=build-tag) | 46-case corpus qualified |
| RIT Uroob | [3.0](https://gitlab.com/rit-fonts/rit-uroob/-/jobs/artifacts/3.0/download?job=build-tag) | 46-case corpus qualified |
| RIT Keraleeyam | [3.2.2](https://gitlab.com/rit-fonts/rit-keraleeyam/-/jobs/artifacts/3.2.2/download?job=build-tag) | 46-case corpus qualified |
| RIT Meera New | [1.6.2](https://gitlab.com/rit-fonts/MeeraNew/-/jobs/artifacts/1.6.2/download?job=build-tag) | Related redesign of Meera, corpus qualified |
| RIT Rachana | [1.4.7](https://gitlab.com/rit-fonts/RIT-Rachana/-/jobs/artifacts/1.4.7/download?job=build-tag) | Related Rachana revision, corpus qualified in supported regular and bold |

Only supported upright normal/bold releases are shipped; italic faces are not
silently simulated. Pango's private bundled font map measured all 46 static
Malayalam corpus lines at 32/48 px in each shipped weight. The five display-only
families lack coverage on one or two rare corpus lines. In a final title render,
any actual unknown or substituted glyph is rejected; browser font loading
does not prove every character is supported. No caption presets were added
for these fonts. Width measurements on rare fallback lines are not a native
family qualification. The proper decision is based on the exact requested
text, not a blanket judgment of creative quality.

![Original RIT browser specimens](../docs/images/rit-font-specimens.png)

![Native original title treatment specimens](../docs/images/rit-native-title-collection.png)
