# neilkodner.com

Photography portfolio of Neil Kodner, live at [neilkodner.com](https://neilkodner.com).
A static site built with [Eleventy](https://www.11ty.dev/) and deployed to GitHub Pages by
GitHub Actions on every push to `main`. No server, no database, no scheduled jobs.

## The site

| Page | What |
|---|---|
| `/` | Name, role and location, the opening hockey photograph with a link to Hockey, one Street preview, and the assignment contact block |
| `/hockey/` | The main portfolio, hand-sequenced, ending in the `#assignments` contact block |
| `/street/` | Street and travel together, same one-column layout as Hockey, place names as captions |
| `/places/` | Landscapes, travel, landmarks and drone photos, in rows |
| `/flight/` | Air shows and birds, in rows |
| `/elsewhere/` | Forwards old links to Places or Flight |
| `/about/`, `/contact/` | A short first-person introduction with Palomino, and the email address |

Navigation is Hockey, Street, Places, Flight, About, Contact; the footer adds LinkedIn. Every
page uses the dark look first built for `/hockey/` (December 2026): ground `#101820`, Archivo
600 for the name and headings, system sans for everything else. The earlier "Dateline"
proposal, research and brief are in [`docs/redesign/`](docs/redesign/).

The previous site (R2 bucket, `catalog.json`, slideshow, lightbox) and its documentation were
removed. They survive in git history: commit
[`8869580`](https://github.com/neilkod/neilkodner.com/tree/8869580) is the last version of the
old site, with its README, ROADMAP, architecture review and build prompts.

## Publishing photos

**With Claude Code:** export JPEGs from Lightroom, at any size, into
`~/Pictures/Portfolio Inbox`, then type `/add-photos hockey` (or `street`, `places`, `flight`) in this
project. It resizes them, writes the alt text and captions, picks a spot in the gallery, shows a
screenshot, and publishes after a yes. The skill is in `.claude/skills/add-photos/`.

**By hand:**

1. **Export from Lightroom.** JPEG, sRGB, long edge 3000 px, quality 88,
   output sharpening Screen / Standard, metadata "Copyright & Contact Info Only",
   **Remove Location Info** on.
2. **Put the file in the gallery folder**: `src/photos/hockey/`, `src/photos/street/`,
   `src/photos/places/` or `src/photos/flight/`. Lowercase file names.
3. **Add it to the gallery file** in `src/_data/galleries/` (`hockey.yml`, `street.yml`,
   `places.yml`, `flight.yml`). Order in the file is the order on the page; to reorder, move a whole
   block (from its `- ` line to the next):

   ```yaml
   - row: full            # hockey: lead | full | medium | upright | pair
     id: 13               # street: wide | upright | pair | coda
     file: hockey/dsc04395.jpg
     alt: What is in the picture, in plain words.
     caption: One plain line, facts only. Optional.
   ```

   `id` is the photo's link anchor (`/hockey/#13`). Never renumber existing ones; give a new
   photo an unused number. A `pair` has `photos:` with two `file`/`alt` entries, and either one
   `caption` for both or a `caption` on each photo. The comment at the top of each file
   explains the rest. Hockey and Street use `src/_includes/gallery.njk`; Places and
   Flight use `src/_includes/rows.njk`.

   **Homepage photos** are set by hand in `src/index.njk`: change the file path, alt text,
   caption and link there.
4. **Commit and push to `main`.** The site updates in about two minutes.

The build stops with an error if a photo has no alt text, if a file is missing, or if a
photo still carries GPS location data.

## Working locally

```sh
npm install
npm start          # http://localhost:8080, rebuilds on save
npm run build      # writes _site/
```

The first build takes a few minutes because it makes AVIF and JPEG copies of every photo at
several widths. Later builds reuse them.

## Where things are

| Path | What |
|---|---|
| `src/_data/site.yml` | Name, email, LinkedIn link, navigation |
| `src/_data/galleries/*.yml` | Photo order, captions, alt text |
| `src/index.njk` | Homepage (its photos are chosen in this file) |
| `src/about.njk`, `src/contact.njk` | About and Contact text |
| `src/css/site.css` | All styles (the only stylesheet). Colours and spacing are tokens at the top |
| `src/_includes/` | Page shell (`base.njk`), Hockey/Street layout (`gallery.njk`), Home contact block |
| `src/_data/redirects.yml` | Old URLs that forward to new pages |
| `eleventy.config.js` | Image sizes, Open Graph images, GPS check |
| `.github/workflows/deploy.yml` | Build and deploy on push to `main` |

## Analytics

Visits are counted by [GoatCounter](https://neilkodner.goatcounter.com) without cookies. Clicks on
the email links appear there as `email-home`, `email-hockey`, `email-about` and `email-contact`.
The script is in `src/_includes/base.njk`; visits to the local dev server are ignored. To leave out
your own visits, open `https://neilkodner.com/#toggle-goatcounter` once in each browser you use.

## Deployment

In the repository's Settings → Pages, Source must be set to **GitHub Actions**. Each push to
`main` runs `deploy.yml`, which builds the site and publishes `_site/`. Resized images are
cached between runs, so a deploy without new photos takes about two minutes end to end.

## Open items

- The launch photos are 2000 px placeholders copied from the old R2 bucket. Replace them with
  3000 px Lightroom exports.
- `confirm:` notes in `src/_data/galleries/*.yml` list facts still to check (mostly venues and
  opponents). They never appear on the site.
- The old R2 bucket and its four repository secrets can be deleted once the bucket is no longer
  needed as a backup.
