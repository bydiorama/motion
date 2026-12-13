---
slug: style/brand-system
kind: style
summary: Calm grid, generous space. For identity presentations.
status: draft
origin: designed
tokens:
  beat: 3
surface:
  canvas: dark ink
  texture: null
  accent_colours: 1
  typefaces: 1
uses:
- scene/specimen-grid
- scene/grid-wall
- fx/mosaic-fill
- fx/stagger-fill
- type/style-multiply
- transition/step-wipe
- scene/logo-reveal
- fx/path-draw
- fx/shape-morph
- fx/grid-ripple
- type/mask-reveal
- transition/cover-reveal
- rig/layer-stack
- scene/bento-grid
- scene/post-carousel
- scene/strip-cycle
- transition/band-sweep
avoids:
- texture/dither
- transition/torn-edge
- type/scramble
formats:
- '16:9'
- '4:5'
- '9:16'
duration:
  min: 40
  max: 90
  unit: s
since: 0.5.0
---

## Character

Build the lockup on an ink ground with fine rules and light display type. Move each piece one grid interval at a time. Hold the mark alone at centre and change one colour per beat.
