# ArtFlow — Create Without Limits

ArtFlow is an interactive generative-art studio that runs entirely in the browser: no account and no API keys. The only server code is a pair of small Netlify functions for private visitor analytics. You pick a style, shape it with live controls, and export the result as a high-resolution PNG.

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

## Private analytics dashboard (`/admin`)

The Netlify site has a password-protected dashboard at **`/admin`** showing visitors, page views, visitors by country and city, live visits, referrers, devices and browsers, app activity (artworks generated, PNG downloads, saves, share links) and API requests with error counts. It covers today, 7, 30 or 90 days.

- **Tracking** (`src/analytics/tracker.ts`) sends batched page views and app events to `/api/track`. It uses no cookies and stores no IP addresses or IDs. Country and city come from Netlify's edge geolocation, and each browser is counted once per day by remembering only the date of its last visit. Tracking is off on `localhost`, and the dashboard has a switch to stop counting your own visits.
- **Bots.** Crawlers (identified by user agent) and automated browsers (`navigator.webdriver`) are stored separately and named, for example Googlebot, Bingbot, ClaudeBot, Facebook or Headless Chrome. The dashboard's **Filter out bots** switch is on by default and hides them from every number. Switch it off to include them. The *Bots & crawlers* card shows which ones visited either way. The GitHub Pages copy reports to the Netlify site.
- **Storage** is Netlify Blobs. Each UTC day is a JSON aggregate, sharded while live and updated with ETag-conditional writes so concurrent visits never overwrite each other. Finished days are compacted into one record.
- **Functions** live in `netlify/functions/`: `track.mts` handles `POST /api/track`, and `admin.mts` handles `POST /api/admin/login` and `GET /api/admin/stats`. Shared code is in `netlify/lib/analytics.ts`.
- **Password.** Set the site environment variables `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` in Netlify (Site configuration → Environment variables). Sign-in returns an HMAC-signed token valid for 7 days, and changing either variable signs every session out.
- **Local development.** `@netlify/vite-plugin` runs the functions and an emulated Blobs store inside `npm run dev`. Start it with `ADMIN_PASSWORD=… ADMIN_SESSION_SECRET=… npm run dev` and open `/admin/index.html`. Preview and branch deploys write to a separate `analytics-preview` store, so testing never touches production stats.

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
  analytics/    visit and event tracker
  admin/        the /admin dashboard (separate entry: admin/index.html)
netlify/
  functions/    track + admin serverless functions
  lib/          analytics storage (Netlify Blobs)
  hooks/ utils/ types/ styles/
```

- **Rendering.** Generators draw into an off-screen layer through a resolution-independent `RenderEnv`. All sizes are expressed in `unit` (1/720 of the shortest side), so a thumbnail, the live preview and a 4K export share the same composition. The engine composites the layer and then applies bloom, vignette and grain.
- **p5.js** owns the live canvas: pixel density, the `requestAnimationFrame` draw loop, resizing and mouse tracking. Static renders are scheduled after a paint, so the loading state can appear first.
- **Determinism.** A seeded Mulberry32 RNG and seeded simplex noise are created per render, with no global random state.
- **Performance.** The canvas subscribes to the store outside React, so it never re-renders through React. Slider drags render at draft quality and then refine. Thumbnails go through an idle-time queue with a cache. Quality levels cap the number of animated particles, and lower-end devices default to Draft.

`dev/harness.html` (served by `npm run dev` at `/dev/harness.html`) renders every generator and variant as a contact sheet with timings. Add `?mode=presets` to see the presets.
