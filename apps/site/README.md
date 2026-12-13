# Diorama Motion homepage

This private Astro app is separate from the Motion library, CLI, and plugins. Use Node 24 and pnpm 10. Run `pnpm --dir apps/site install --frozen-lockfile`, then `pnpm --dir apps/site dev`, `pnpm --dir apps/site check`, or `pnpm --dir apps/site build`. `pnpm --dir apps/site preview` serves the static build in `apps/site/dist/`. The root package does not install or build this app.

## Scope and implementation

- Follow the Diorama Astro boilerplate’s static, no-router document shell, local fonts and checked build. Follow `bydiorama/ui`’s co-located `apps/site/{src,public,scripts}` layout, site-owned static output, token-based styling and localhost preview. Unlike UI’s existing pnpm workspace, this app keeps its own lockfile so Motion’s package install and release have no new dependencies. Do not copy deployment or workflow configuration.
- The approved Paper Filmstrip homepage (`PaF`, desktop `a1KEU` and mobile `a1MCZ`) uses one semantic layout. The intro pins briefly as the ruler advances and hands off to the fixed dock. Replay returns to the opening. Reduced motion and short viewports keep both intro states in normal document flow; the chapter links and rail controls still work.
- Below the opening, the page plays this repository's own moves and films with their own numbers. Each section's resting frame is its Paper frame. `src/lib/sequence.ts` decides which sequence plays and when (tested without a browser), `player.ts` connects it to the page, and `stages.ts`, `films.ts` and `closing.ts` hold the sequences. All of it, with the renderer, loads once Films is half a screen away.
- A sequence starts when 60% of what moves is clear of the dock, plays once per visit, and is ready again only after its section has left the screen. One plays at a time. Using a control in a stage stops it and leaves the control to the visitor. Reduced motion and no script show the resting frame.
- The three studio films have silent clips over their stills. Only approved client clips may be added; see [asset provenance](ASSETS.md).
- No subpages or deployment configuration. The approved intro render, exact cue timing, and corresponding JSON are not available: the site uses only the approved opening and end art, with no fabricated timecodes. The handoff uses the README’s film-as-editable-JSON description and the explicitly labelled example source links to the starter film. The Workflow and Direction windows are examples, not embedded copies of the studio.
- Paper opening/handoff: `a1KXJ` → `a1KW1` (desktop), `a1MDN` → `a1MEK` (mobile). `390 × 782` matches the mobile Paper composition with the device-only 62 px status bar removed; do not render device chrome in the page.
- `pnpm --dir apps/site theme` regenerates the UI token stylesheet from the Filmstrip seed; `check` verifies it against the pinned UI CLI. See [asset provenance](ASSETS.md). Keep screenshots outside the repository and keep `apps/site` out of the npm tarball.

## Verification

Build and preview the static output. Check the opening, pin-in/out and Replay at 1440 and 390 CSS px, plus an intermediate width. Exercise the rail with buttons, swipe and keys, the dock with anchors and keyboard, installed fonts and both install commands, and the unpinned reduced-motion flow. Scroll the whole page at reading pace to see every sequence start, settle on its resting frame and give way to the next. For changes to file placement, compare `npm pack --json` archives from the base and proposed revisions without publishing.
