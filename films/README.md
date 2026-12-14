# Edit a starter

Each `.film.json` plays by itself. Edit the matching `.film.mjs` to change the content and rebuild the light, labels and timing together. Run these commands from a checkout with the root dependencies installed.

```sh
node bin/motion.mjs make films/craft-reel.film.mjs
node bin/motion.mjs preview films/craft-reel.film.json
node bin/motion.mjs pace films/craft-reel.film.json
node bin/motion.mjs check films/craft-reel.film.json
```

`make` replaces edits made directly in the JSON. To work on a copy, keep `light.mjs` beside the builders and `library.json` one directory above Showcase. Use the studio’s separate tune file for timing overrides and notes. Check for orphaned scene or layer IDs when moving a tune to another cut.

## Craft Reel in four themes

Change `words` to three short lines, including punctuation. Try `['Design.', 'Typography.', 'Play.']` and set `theme.accent` to `'#EE9B68'`. The builder estimates a shared size for Latin lettering, accents the last word and staggers three folds with the revealing blocks. Preview long words and descenders in the intended face. Reduce the 10.4 cap or the 49 width budget in `fit` if a line touches the field. Direct edits to `props.text` in JSON keep the previous sizing and accent selection.

The Brand preview plays the actual `blocks` scene. The poster is at scene time 2.20 s, or 11.17 s in the full film. The following chart is a sample five-shot edit. The five `shots` values are frame counts. They determine the bar heights, labels and total of 12,480 frames. The fourth bar carries the accent.

For colour alone, change `theme.accent`. To switch the entire theme in a copy of the JSON, replace `theme` with one of these objects. The original film contains the full dark page theme. Leave the scenes untouched.

| Brand option | Replacement |
| --- | --- |
| Light blue | `{"scheme":"light","accent":"#2440F0"}` |
| Light red | `{"scheme":"light","accent":"#E8452C"}` |
| Hockney dark | `{"ui":"hockney","scheme":"dark"}` |

The light settings use the renderer’s fallback typeface. Use this checkout’s CLI to see the echo outlines in Craft Reel. The published 0.4.1 CLI omits those outlines.

## The other five films

| Film | First edit | Check after rebuilding |
| --- | --- | --- |
| Bento Reel | Change the ferro wordmark, accent or `displacement` coefficients. The second grid samples the same function 2.1 radians ahead. | The two sheets need to meet at the loop seam. Keep the 8.1 s period in sync with three 2.15 s holds and three 0.55 s swaps, the stagger offsets and the status keys. |
| Showcase | Choose catalogue labels and a matching highlighted name in `wall`. The counters and total read the checkout’s library. | Check both dissolves and the selected name as it crosses the right edge. |
| Feature announcement | Each of the five `hours` columns from 09 through 13 contains three team values. Set 1 for busy and 0 for free. | The grid and Tuesday answer share the first all-zero column. Leave at least one common opening. |
| Signal Reel | Edit the three pairs of percentage coordinates in `points` and the pin labels. | Positions drive the pins and the connecting light. Keep the curves inside the route bounds and clear of labels. |
| Post Carousel | Replace `data` with twelve monthly hours starting at a positive maximum. | Both presentations use the same slides. The example assumes a decrease, from 100 hours to 82. If changing hold or turn lengths, match the `pass` arguments to each carousel. |

The effects use Motion tracks, CSS gradients and fixed cells. The builders encode light samples into the standalone JSON, so the generated files can be much larger than their source, especially Bento. Edit the functions before regenerating.

## Rebuild and refresh

```sh
for source in films/*.film.mjs
do
  node bin/motion.mjs make "$source"
done
node apps/site/scripts/render-starters.mjs
```

The poster script uses ffmpeg and the local CLI to render the six starter thumbnails and four Brand frames. After a recut, check the Craft poster against the start of `blocks` and update `brandFrame` in `apps/site/src/lib/content.ts` if the local time changes.
