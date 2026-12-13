---
name: add-photos
description: Add photos Neil exported from Lightroom to his portfolio site. Takes the exports in ~/Pictures/Portfolio Inbox, resizes them, writes alt text and captions, places them in the Hockey, Street, Places or Flight gallery, shows a screenshot, and publishes after a yes. Use when Neil types /add-photos or asks to add, upload or put new photos on neilkodner.com.
argument-hint: "[hockey|street|places|flight] [notes about the photos or where they go]"
---

# Add photos to the portfolio

Request: $ARGUMENTS

Neil exports from Lightroom himself (JPEG, any size) into `~/Pictures/Portfolio Inbox`.
Everything after that is this skill. If he names a different folder, pass it with `--inbox`.

## 1. Get ready

- Gallery: from the request. If it isn't given and the photos don't make it obvious, ask.
  Street is people and moments in cities. Places is landscapes, travel, landmarks and drone
  photos. Flight is air shows and birds.
- `git fetch origin main`, then start a new branch from `origin/main` named
  `claude/add-photos-<short-topic>`. If there are uncommitted changes, leave them alone:
  stop and ask.
- Run `npm ci` if `node_modules` is missing.
- If the inbox doesn't exist, create it, tell Neil to export there, and stop.

## 2. Import

From the repo root:

```sh
node .claude/skills/add-photos/import.mjs <gallery>
```

It writes masters to `src/photos/<gallery>/` (3000 px long edge, sRGB, no location data) and
prints JSON: `nextId`, what was `added` (with a `preview` path for each), and what was `skipped`.
The exports stay where they are. `--only a.jpg,b.jpg` limits it to some of them.

- `sameName`: the file name is already on the site, in any gallery, so it was not added.
  - `looksSame: true`: a duplicate. Leave it out and say so; don't ask. Only if Neil asked to
    update that photo, rerun with `--only <name> --replace <name>` (same gallery only).
  - `looksSame: false`: probably a different photo, since camera numbering repeats, or a new
    crop. Look at both, then ask Neil to rename the export or confirm it is a replacement.
- `lookalikes`: look at both. If it is the same picture, ask before adding it again, and
  delete the new master if he says no.
- `small: true`: say the export is under 2000 px and may look soft.
- Nothing in the inbox: say so and stop.

## 3. Look at every preview, then edit the gallery file

Read each `preview` image. Then add blocks to `src/_data/galleries/<gallery>.yml`, following
the comment at the top of that file and CLAUDE.md.

- **id**: count up from `nextId`. Never change an existing id.
- **row**: Hockey: `full` or `medium` for horizontals, `upright` for verticals; `lead` stays
  the first block and changes only if asked. Street: `wide` or `upright`; `coda` is for the
  last frame. Places and Flight have no rows.
- **alt**: what is in the picture, in plain words. Don't guess anyone's gender or name.
- **caption**: only facts Neil gave, that can be read in the frame (a jersey, a sign, a
  scoreboard), or the capture date. A matching date is not proof of an opponent or a venue.
  Hockey: matchup, venue, month and year. Street: the place only, with the capture month in
  `date:`. Places and Flight: the subject or place, also with `date:`. Leave out what is unknown and
  add a `confirm:` note.
- **Order**: follow the request. Otherwise choose a spot yourself: mix sizes, and keep
  near-identical moments apart.
- Update the page's description in `src/<gallery>.njk` only if the new photos make it wrong.

## 4. Check

- `npm run build` must pass.
- Serve `_site` and look at the new photos on the page at desktop width and 390 px. No
  cropping, nothing taller than the screen, no sideways scrolling.
- Existing ids are all still in the built page.

## 5. Show Neil and ask once

Show the screenshots and list each photo with its caption, its place in the order, and
anything in a `confirm:` note. Then ask whether to publish. Publishing needs his yes in this
conversation: merging to `main` puts the photos on the live site. A yes given before he has
seen them doesn't count, unless he said to skip the review.

## 6. After a yes

1. Commit only the new masters, the gallery file, and the page description if it changed.
   Never commit an original export; check that each file is under 5 MB.
2. Push, open a PR and merge it.
3. Move the published exports out of the inbox, naming only those files:
   `node .claude/skills/add-photos/import.mjs --done a.jpg,b.jpg`
4. Check that the deploy workflow succeeded, and give him links to the new photos
   (`https://neilkodner.com/<gallery>/#<id>`).

If he says no, ask what to change. Leave the exports in the inbox.
