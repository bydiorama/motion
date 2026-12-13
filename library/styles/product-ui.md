---
slug: style/product-ui
kind: style
summary: Interface up close, led by the cursor. For app demos.
status: draft
origin: designed
tokens:
  beat: 2.5
surface:
  canvas: white
  texture: null
  accent_colours: 1
  typefaces: 1
uses:
- scene/zoomed-ui
- ui/cursor-click
- ui/prompt-typing
- ui/tour-hold
- ui/streamed-result
- transition/blur-dissolve
- type/shimmer
- transition/stack-over
- transition/push
- fx/odometer
- rig/browser-window
- rig/tab-stack
- transition/camera-travel
avoids:
- texture/ascii
- transition/torn-edge
- rig/orbit-ring
formats:
- '16:9'
- '9:16'
duration:
  min: 30
  max: 60
  unit: s
since: 0.5.0
---

## Character

Enlarge the interface until its labels read clearly. Frame it with a fine keyline on a pale surface. Follow the cursor, let the selected control take the accent, then stop the camera while the result appears.
