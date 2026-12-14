# Print: five starter films in four new looks

Flat sheets, hard cuts, one very large word or number per sheet, and ink that moves inside letters and bars. The homepage plays one clip of each film. The starter files in `films/` keep their own look.

These studies don't use bydiorama/ui on purpose. They exist to show the same films in looks of their own, so they bring their own colours and faces. Everything in them is abstract or sample copy.

| Film | What it is built on | On the homepage |
| --- | --- | --- |
| `craft` | A list of moves. Each shot divides the frame into as many parts as it has pieces. | Hockney |
| `feature` | A calendar, and one free hour in it. | Page |
| `showcase` | A dictionary with an A to Z index down its edge. | Bit |
| `post` | Four slides, swiped and then shown as posters, with the homepage's ribbon of light. | Page |
| `bento` | One sheet cut three ways into six tiles. | Paper |

Signal Reel isn't here yet.

## The looks

- **Page:** near-black and blue, Aspekta and Paper Mono. The website's own colours.
- **Paper:** warm paper, blue and red, Spectral and Courier Prime, with a round-dot screen.
- **Hockney:** pool blue, pink and stucco, Host Grotesk and Spline Sans Mono. Craft has no screen in this look, and one quiet gradient per shot.
- **Bit:** black and white only, Martian Mono. Every tone is typed in characters.

## Where to edit

| File | What it holds |
| --- | --- |
| `themes.mjs` | Colours, faces and screens of the four looks |
| `print-all/kit.mjs` | How a look prints: pairs of ground and ink, cuts, marks, turns. `quiet` is the lighter treatment Post Carousel uses |
| `print-all/<film>.film.mjs` | The film: words, figures, shots |

`print(name, { quiet: true, … })` gives a film the light cut of its display face, small capitals in the mono face, and `K.light`: a ribbon on a fixed square lattice. The ribbon is the homepage's own, `lightFold` in `apps/site/src/lib/matrix.ts`, so a change there changes Post Carousel the next time it is built.

Craft Reel takes its sheets from `print/craft.mjs`, and in Bit from `light/ascii.mjs`.

## Rebuild

From the repository root, with its dependencies, Playwright's Chromium and ffmpeg installed:

```sh
node studies/direction-2/print-all/build.mjs                         # make, check, pace and render all 20
node studies/direction-2/print-all/build.mjs make render post-page   # some steps, some films
node apps/site/scripts/cut-clips.mjs                                 # the homepage's five clips
```

JSON, pictures and renders are generated and not committed. `motion check` warns about layers that start outside the frame. That is how the sheets and the enlarged words come in.

Two more checks:

```sh
node studies/direction-2/contrast.mjs print-all/post-page            # text against what is behind it
python studies/direction-2/flash.py studies/direction-2/print-all/renders/*.mp4   # flashing, WCAG 2.3.1
```

## Fonts

All in `fonts/`, each under the SIL Open Font License with its licence beside it: Courier Prime, Host Grotesk, Martian Mono, Paper Mono, Spectral and Spline Sans Mono. Aspekta comes with Motion.
