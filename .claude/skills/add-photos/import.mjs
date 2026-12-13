// Turns Lightroom exports into web masters for one gallery. Used by SKILL.md.
//
//   node .claude/skills/add-photos/import.mjs <hockey|street|places|flight>
//        [--inbox <dir>] [--only a.jpg,b.jpg] [--replace a.jpg] [--previews <dir>]
//   node .claude/skills/add-photos/import.mjs --done a.jpg,b.jpg [--inbox <dir>]
//
// Run from the repo root. Prints JSON. Never changes or deletes an export;
// --done only moves finished ones to <inbox>/Added/<date>/.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";
import exifr from "exifr";
import yaml from "js-yaml";

const GALLERIES = ["hockey", "street", "places", "flight"];
const LONG_EDGE = 3000;
const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    inbox: { type: "string", default: path.join(os.homedir(), "Pictures", "Portfolio Inbox") },
    only: { type: "string" },
    replace: { type: "string" },
    previews: { type: "string" },
    done: { type: "string" },
  },
});
const list = (s) => (s || "").split(",").map((x) => x.trim()).filter(Boolean);
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const freePath = (dir, name) => {
  const { name: base, ext } = path.parse(name);
  let p = path.join(dir, name);
  for (let n = 2; fs.existsSync(p); n++) p = path.join(dir, `${base}-${n}${ext}`);
  return p;
};

if (!fs.existsSync(opt.inbox)) fail(`No inbox folder at ${opt.inbox}`);

if (opt.done !== undefined) {
  const names = list(opt.done);
  for (const n of names) {
    if (n !== path.basename(n) || !fs.existsSync(path.join(opt.inbox, n))) fail(`Not in the inbox: ${n}`);
  }
  const d = new Date();
  const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, "0")).join("-");
  const dir = path.join(opt.inbox, "Added", day);
  fs.mkdirSync(dir, { recursive: true });
  const moved = names.map((n) => {
    const to = freePath(dir, n);
    fs.renameSync(path.join(opt.inbox, n), to);
    return to;
  });
  console.log(JSON.stringify({ moved }, null, 2));
  process.exit(0);
}

const gallery = positionals[0];
if (!GALLERIES.includes(gallery)) fail(`Say which gallery: ${GALLERIES.join(", ")}`);
const ymlPath = `src/_data/galleries/${gallery}.yml`;
if (!fs.existsSync(ymlPath)) fail("Run this from the repo root.");

// 64-bit difference hash: near-identical pictures differ in only a few bits,
// whatever their size or file name.
async function dhash(input) {
  const px = await sharp(input).rotate().greyscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
  const bits = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(px[y * 9 + x] > px[y * 9 + x + 1]);
  return bits;
}
const distance = (a, b) => a.reduce((n, bit, i) => n + (bit !== b[i]), 0);

const known = [];
for (const g of GALLERIES) {
  const dir = `src/photos/${g}`;
  for (const f of fs.readdirSync(dir).filter((f) => /\.jpe?g$/i.test(f))) {
    known.push({ file: `${g}/${f}`, hash: await dhash(path.join(dir, f)) });
  }
}

const all = fs
  .readdirSync(opt.inbox, { withFileTypes: true })
  .filter((e) => e.isFile() && !e.name.startsWith("."))
  .map((e) => e.name)
  .sort();
const usable = all.filter((f) => /\.(jpe?g|tiff?|png)$/i.test(f));
const only = list(opt.only);
const replace = list(opt.replace);
for (const n of [...only, ...replace]) if (!usable.includes(n)) fail(`Not in the inbox: ${n}`);

const previews = opt.previews || fs.mkdtempSync(path.join(os.tmpdir(), "add-photos-"));
fs.mkdirSync(previews, { recursive: true });

const added = [];
const skipped = all.filter((f) => !usable.includes(f)).map((f) => ({ export: f, why: "not a JPEG, TIFF or PNG" }));

for (const name of usable.filter((f) => !only.length || only.includes(f))) {
  const src = path.join(opt.inbox, name);
  const base = path.parse(name).name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  const out = `src/photos/${gallery}/${base}.jpg`;
  try {
    if (!base) throw new Error("the file name has no letters or numbers");
    const hash = await dhash(src);
    const replacing = replace.includes(name);
    // Same file name anywhere on the site: never added again. looksSame says
    // whether it is also the same picture (camera numbering repeats over time).
    const sameName = known.filter((k) => path.parse(k.file).name.toLowerCase() === base);
    const clash = sameName.find((k) => !(replacing && k.file === `${gallery}/${base}.jpg`));
    if (clash) {
      const looksSame = distance(clash.hash, hash) <= 6;
      skipped.push({ export: name, why: `already on the site as ${clash.file}`, sameName: true, looksSame });
      continue;
    }
    const lookalikes = known
      .filter((k) => k.file !== `${gallery}/${base}.jpg`)
      .map((k) => ({ file: k.file, distance: distance(k.hash, hash) }))
      .filter((k) => k.distance <= 6);

    // reviveValues: false keeps the camera's own local date and time, as text.
    const exif =
      (await exifr
        .parse(src, { reviveValues: false, pick: ["DateTimeOriginal", "Make", "Model", "Artist", "Copyright"] })
        .catch(() => null)) || {};
    const ifd0 = {};
    for (const k of ["Make", "Model", "Artist", "Copyright"]) if (exif[k]) ifd0[k] = String(exif[k]);
    const date = exif.DateTimeOriginal ? String(exif.DateTimeOriginal) : null;

    // Only the fields above are written back, so location never gets through.
    const buf = await sharp(src)
      .rotate()
      .resize({ width: LONG_EDGE, height: LONG_EDGE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .withIccProfile("srgb")
      .withExif({ IFD0: ifd0, ...(date ? { IFD2: { DateTimeOriginal: date } } : {}) })
      .jpeg({ quality: 88, mozjpeg: true, progressive: true })
      .toBuffer();
    const gps = await exifr.gps(buf).catch(() => null);
    if (gps && gps.latitude != null) throw new Error("location data survived the resize");

    const { width, height } = await sharp(buf).metadata();
    const preview = path.join(previews, `${base}.jpg`);
    await sharp(buf).resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toFile(preview);
    fs.writeFileSync(out, buf);
    known.push({ file: `${gallery}/${base}.jpg`, hash });
    added.push({
      export: name,
      file: `${gallery}/${base}.jpg`,
      size: `${width}x${height}`,
      megabytes: +(buf.length / 1e6).toFixed(2),
      shape: width > height ? "horizontal" : width < height ? "vertical" : "square",
      small: Math.max(width, height) < 2000,
      captured: date,
      camera: exif.Model || null,
      preview,
      ...(replacing ? { replaced: true } : {}),
      ...(lookalikes.length ? { lookalikes } : {}),
    });
  } catch (e) {
    skipped.push({ export: name, why: e.message });
  }
}

const ids = [];
for (const p of yaml.load(fs.readFileSync(ymlPath, "utf8")).plates) {
  for (const x of [p, ...(p.photos || [])]) if (x.id != null) ids.push(Number(x.id));
}
console.log(JSON.stringify({ gallery, inbox: opt.inbox, nextId: Math.max(0, ...ids) + 1, added, skipped }, null, 2));
