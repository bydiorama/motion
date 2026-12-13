---
slug: style/editorial-type
kind: style
summary: Typography is the hero. For type, design and writing tools, and brand manifestos.
status: draft
origin: designed
tokens:
  beat: 1.0
  transitions: calm
surface:
  canvas: alternates light and dark
  texture: texture/dither
uses:
- type/writing-ticker
- type/per-word-restyle
- type/style-multiply
- scene/specimen-grid
- ui/collab-cursors
- transition/light-dark-flip
- type/tracking-in
- type/scribble-highlight
- type/mask-reveal
avoids:
- fx/mosaic-fill
formats:
- '1:1'
- '16:9'
duration:
  min: 30
  max: 45
  unit: s
since: 0.3.0
---

## Character

Set light display lines against a precise column edge. Change scale or alignment once per second on the music. Carry one blue rule across a cut from ink to paper.
