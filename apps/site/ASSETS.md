# Homepage asset sources

The introductory fallbacks and studio posters below come from the approved [Motion Library page in Paper](https://app.paper.design/file/01M5D1CCKC5MQZ9JZJ83G954CR/PaF). A site build uses only local assets. The chapter grounds share the opening’s square lattice. Each uses its own procedural composition and palette, with a CSS fallback.

| File in `public/media/filmstrip/` | Paper asset ID |
| --- | --- |
| `intro/open.png` | `3H5VZRSBAA5DM5JDM7JHTV54RG` |
| `intro/brief.png` | `74MYK5JR53J8ARRKWE4544QYPX` |
| `intro/source.png` | `0ZXH8MXTYRXQD4FN4SYV9M0DC2` |
| `intro/echo.png` | `46ZYM42GMV2GYXW5V0B6DB7V1N` |
| `intro/title.png` | `7759EKHRYP9520YMP503NSX4CC` |
| `intro/edit.png` | `5G8C10AN07YRMHGTYAXMYAYFPH` |
| `intro/open-mobile.png` | `70KW7AV35BS8MHHDR6WMJE68H1` |
| `intro/brief-mobile.png` | `1D8R3P0P8J4DE0AFJZF2RRNYWM` |
| `intro/source-mobile.png` | `6JY56EPKKDB0BRNJ948C30BC0F` |
| `intro/echo-mobile.png` | `2F632VDRRMK7D4E21X5RXRRWCJ` |
| `intro/title-mobile.png` | `6MFD5E264FHRARS4V277R4FHQD` |
| `grain.png` | `518GBXM5CRZDFEJB1ZMBYJ18R6` |
| `hillary.jpg` | `78KXZ4VQ3KR98N01X6AQJ7QJNS` |
| `agentic-ui.jpg` | `5BY1PQ4VT4P4BD6E5NQAVPSEBY` |

## Local renders and studio footage

| File in `public/media/filmstrip/` | Source |
| --- | --- |
| `hillary.mp4`, `jazz-days.mp4`, `agentic-ui.mp4` | Silent clips of the three studio films, supplied and approved by Diorama for this page |
| `jazz-days.jpg` | The still that goes with its clip, from the same delivery; it replaces the Paper still |
| `clip-*.mp4`, `clip-*.jpg` | Five of the starter films in other looks, cut from the renders of `studies/direction-2/print-all/*.film.mjs` by `apps/site/scripts/cut-clips.mjs`. Each still is its clip's last frame. Abstract elements and sample copy only, no client material |
| `starter-*.png` | Each matching `films/*.film.json` rendered with Motion CLI `stills` at its own `poster` time and half scale, then fitted within 288 × 225 without cropping |
| `page-theme.png` | The `blocks` scene from `films/craft-reel.film.json` at scene time 2.2 s, in the film's own theme |
| `theme-blue.png`, `theme-red.png`, `theme-hockney.png` | The same frame with the entire theme replaced by the corresponding setting in `src/lib/content.ts` |

Run `node apps/site/scripts/render-starters.mjs` to regenerate the ten starter and Brand PNGs. The script checks the poster against the fourth scene's start, then renders the isolated scene at the same local time used on the page. The website draws the moving band over these frames.

Aspekta is the variable font distributed with bydiorama/ui (UI registry revision `4a2c07c5f4fae81f66317ebe2f63ee18dc4a6cc6`). [Paper Mono](https://github.com/paper-design/paper-mono/releases/tag/v1.000) is the upstream variable WOFF2. Both SIL Open Font licences are in `public/licenses/`. The button glyphs are from the bydiorama/ui Griddy icon registry (MIT licence in `public/licenses/Griddy-MIT.txt`). The rulers and registration marks are Filmstrip ornament, not control glyphs.

## Studio films: not under the MIT licence

The MIT licence of this repository does not cover the three studio films, as clips or as stills: `hillary.mp4`, `hillary.jpg`, `jazz-days.mp4`, `jazz-days.jpg`, `agentic-ui.mp4` and `agentic-ui.jpg`. They are here only to be shown on this page, with permission. All rights stay with their owners. Do not copy, change or reuse them.
