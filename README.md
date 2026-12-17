# ArtFlow — Create Without Limits

ArtFlow is an interactive generative-art studio that runs entirely in the browser: no account, no backend, no API keys. You pick a style, shape it with live controls, and export the result as a high-resolution PNG.

![stack](https://img.shields.io/badge/React-19-61dafb) ![stack](https://img.shields.io/badge/p5.js-1.11-ed225d) ![stack](https://img.shields.io/badge/TypeScript-5.9-3178c6) ![stack](https://img.shields.io/badge/Tailwind-4-38bdf8)

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build
```

## Features

- **9 generators, 31 pattern types.** Each one is a separate algorithm, not a recolour:
  - **Flow Fields**: silk curves, ribbons, stipple, curl vortex (noise vector fields)
  - **Geometric**: polygon grid, radial rings, rotating tunnel, Truchet tiles
  - **Fractal**: Julia, Mandelbrot deep zooms, Burning Ship, recursive trees
  - **Particles**: constellation network (spatial hash), orbits, bokeh swarm, spiral galaxy
  - **Liquid**: lava blobs, domain-warped marble, aurora curtains
  - **Kaleidoscope**: mandala, crystal, floral (wedge rendering with rotation and mirroring)
  - **Waves**: ridgelines, interference fields, sine mesh, twisted ribbons
  - **Topographic**: contour lines (marching squares), banded terrain, islands
  - **Strange Attractor**: Clifford and De Jong, iterated millions of times and tone-mapped
- **Seeds.** Every artwork is a pure function of its seed and settings, so the same seed and settings always give the same image. Any text works as a seed. You can copy a seed or a share link.
- **Presets.** 16 curated presets, including Cosmic Dreams, Neon Geometry, Liquid Universe, Digital Bloom, Fractal Garden, Ocean Waves, Electric Chaos, Minimal Symmetry, Organic Flow, Abstract Galaxy, Crystal Patterns, Retro Grid and more.
- **Palettes.** Harmony generators (random, monochrome, complementary, analogous, triadic, split, pastel, neon, earth), 16 curated palettes, custom pickers, HEX copy, and background gradient direction.
- **Export.** PNG presets from 1080p up to 4K (landscape, square and portrait) or custom sizes up to 8192 px. Exports are rendered fresh from the generator, never screenshotted. The seed, name and full settings are embedded as PNG `tEXt` metadata, and **My Gallery → Import PNG** restores them.
- **Gallery.** Stored in IndexedDB, so it survives refreshes. You can rename, favourite, search, sort, delete, re-open, regenerate from a seed, remix and download.
- **Explore page.** A featured artwork, a daily creative challenge, art categories, popular presets, and your recent generations. Every image on the page is rendered by ArtFlow's own engine.
- **Animation mode.** Each generator has its own motion, with adjustable speed and pause/resume. Particles react to the mouse, and reduced motion is respected.
- **Studio UX.** Undo and redo (slider drags are grouped into one step), tooltips, toasts, fullscreen preview, collapsible panels, tablet drawers, mobile bottom sheets, and naming suggestions.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Generate a new artwork |
| R | Randomize settings |
| Ctrl/⌘ + Z · Ctrl/⌘ + Shift + Z | Undo · Redo |
| F | Fullscreen preview |
| S | Save to gallery |
| D | Download / export |
| P | Play / pause animation |
| N | New seed |
| [ ] | Previous / next pattern type |
| ? | Shortcut sheet |

Shortcuts are ignored while you are typing in a text field.

## Architecture

```
src/
  generators/   one module per art style + shared params/helpers
  engine/       renderer (layer + post-FX), p5 stage, export, thumbnails, settings
  palettes/     harmony generation + curated palettes
  presets/      curated presets
  store/        Zustand stores: studio (history), gallery (IndexedDB), prefs, toasts, router
  components/   layout, workspace, controls, ui primitives
  pages/        Create, Explore, Gallery, Settings
  hooks/ utils/ types/ styles/
```

- **Rendering.** Generators draw into an off-screen layer through a resolution-independent `RenderEnv`. All sizes are expressed in `unit` (1/720 of the shortest side), so a thumbnail, the live preview and a 4K export share the same composition. The engine composites the layer and then applies bloom, vignette and grain.
- **p5.js** owns the live canvas: pixel density, the `requestAnimationFrame` draw loop, resizing and mouse tracking. Static renders are scheduled after a paint, so the loading state can appear first.
- **Determinism.** A seeded Mulberry32 RNG and seeded simplex noise are created per render, with no global random state.
- **Performance.** The canvas subscribes to the store outside React, so it never re-renders through React. Slider drags render at draft quality and then refine. Thumbnails go through an idle-time queue with a cache. Quality levels cap the number of animated particles, and lower-end devices default to Draft.

`dev/harness.html` (served by `npm run dev` at `/dev/harness.html`) renders every generator and variant as a contact sheet with timings. Add `?mode=presets` to see the presets.
