# neilkodner.com

Photography portfolio. Eleventy 3 static site, deployed to GitHub Pages by
`.github/workflows/deploy.yml` on push to `main` (Pages source must be "GitHub Actions").

## Development

`npm install`, then `npm start` (dev server on :8080) or `npm run build` (output in `_site/`).
Node 20+. Client-side JavaScript: the GoatCounter visit counter
(`src/_includes/base.njk`): no cookies, so no consent banner. Keep it that way.

## Content

- Photos: `src/photos/<gallery>/*.jpg`, Lightroom exports (sRGB, 3000 px long edge, no GPS).
- Order, captions, alt text: `src/_data/galleries/<gallery>.yml`. `confirm:` keys are notes
  for Neil and are never rendered.
- Homepage photo choices are hard-coded in `src/index.njk`. Its opening photo has a vertical crop
  for phones in `src/photos/home/`.
- Hockey and Street share `src/_includes/gallery.njk`; Places and Flight share
  `src/_includes/rows.njk`. `src/elsewhere.njk` only forwards old links to those two.
- Never invent captions, credits, clients, dates or biography. Capture dates come from the
  photo files. Anything unknown stays out or goes in a `confirm:` note.

## Design rules

- One look on every page (taken from the December 2026 /hockey/ redesign): ground `#101820`,
  text `#F3F6F7`. Archivo 600 (self-hosted, `src/fonts/`) for the name and headings only;
  system sans for navigation, body and captions. Tokens are at the top of `src/css/site.css`,
  the only stylesheet.
- The interface is typography, underlined text links, spacing and the occasional 1px rule.
  No accent colour, all-caps text, icons, cards, lightbox or scroll animation.
- Photographs are never cropped, rounded, bordered, shadowed or overlaid with text.
  No image taller than the viewport. Only the first photo on a page loads eagerly.
- Phones show only the name and Contact in the masthead; the footer carries every page.
  On /hockey/, Contact jumps to `#assignments`.
- No photo counts or visible numbering. Photo anchors (`id:` in the gallery files) never change.

## History

The previous R2/catalog site and its docs were removed; commit `8869580` is its last version. Never use
it as a guide to the current code. `docs/redesign/` holds the brief, the proposal and a list of where
the build differs.

## Generated, do not edit

- `_site/` (build output, gitignored)
