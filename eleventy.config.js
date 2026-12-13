import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import Image from "@11ty/eleventy-img";
import exifr from "exifr";

const PHOTOS = "src/photos";
const OUT_IMG = "_site/img/";
const URL_IMG = "/img/";

// Widths are capped at each master's own width (no upscaling).
const WIDTHS = [480, 800, 1200, 1600, 2200, 3000, "auto"];

function imageOptions(widths) {
  return {
    widths,
    formats: ["avif", "jpeg"],
    outputDir: OUT_IMG,
    urlPath: URL_IMG,
    sharpAvifOptions: { quality: 60, effort: 3 },
    sharpJpegOptions: { quality: 80, mozjpeg: true, progressive: true },
    filenameFormat(id, src, width, format) {
      const name = path.basename(src, path.extname(src));
      return `${name}-${id}-${width}.${format}`;
    },
  };
}

async function processPhoto(file, widths = WIDTHS) {
  const src = path.join(PHOTOS, file);
  if (!fs.existsSync(src)) throw new Error(`Photo not found: ${src}`);
  return Image(src, imageOptions(widths));
}

const ratioOf = (meta) => {
  const j = meta.jpeg[meta.jpeg.length - 1];
  return j.width / j.height;
};

function pictureHtml(meta, { alt, sizes, eager = false, cls = "" }) {
  if (alt === undefined || alt === null || String(alt).trim() === "") {
    throw new Error("Every photo needs alt text.");
  }
  return Image.generateHTML(meta, {
    alt,
    sizes,
    loading: eager ? "eager" : "lazy",
    decoding: eager ? "sync" : "async",
    ...(eager ? { fetchpriority: "high" } : {}),
    ...(cls ? { class: cls } : {}),
  });
}

// Width / height of a master, read synchronously from the file header.
function ratio(file) {
  const src = path.join(PHOTOS, file);
  if (!fs.existsSync(src)) throw new Error(`Photo not found: ${src}`);
  const s = Image.statsSync(src, { widths: [null], formats: ["jpeg"] }).jpeg[0];
  return +(s.width / s.height).toFixed(4);
}

// Image files are kept between builds as a cache. Delete any that no page
// references any more (a replaced or removed photo), so they don't get deployed.
function pruneImages(outDir) {
  const imgDir = path.join(outDir, "img");
  if (!fs.existsSync(imgDir)) return;
  const html = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith(".html")) html.push(fs.readFileSync(p, "utf8"));
    }
  };
  walk(outDir);
  const all = html.join("\n");
  for (const f of fs.readdirSync(imgDir)) {
    if (!all.includes(`/img/${f}`)) fs.unlinkSync(path.join(imgDir, f));
  }
}

// Fail the build if any master still carries GPS coordinates.
async function checkGps() {
  const bad = [];
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
      d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]
    );
  for (const f of walk(PHOTOS).filter((f) => /\.jpe?g$/i.test(f))) {
    const gps = await exifr.gps(f).catch(() => null);
    if (gps && gps.latitude != null) bad.push(f);
  }
  if (bad.length) {
    throw new Error(
      `GPS location found in:\n  ${bad.join("\n  ")}\nRe-export with "Remove Location Info" on.`
    );
  }
}

export default function (eleventyConfig) {
  eleventyConfig.addDataExtension("yml,yaml", (contents) => yaml.load(contents));

  eleventyConfig.addPassthroughCopy({
    "src/fonts": "fonts",
    "src/css": "css",
    "src/favicon.svg": "favicon.svg",
    CNAME: "CNAME",
  });
  eleventyConfig.addWatchTarget("src/css/");

  eleventyConfig.on("eleventy.before", checkGps);

  eleventyConfig.addFilter("ratio", ratio);

  // {% photo "hockey/x.jpg", "alt", "<sizes>", eager %}  -> <div class="ph"><picture>
  // Only the first photo on a page should be eager; the rest lazy-load.
  eleventyConfig.addAsyncShortcode("photo", async (file, alt, sizes = "100vw", eager = false) => {
    const meta = await processPhoto(file);
    const r = ratioOf(meta).toFixed(4);
    return `<div class="ph" style="--r:${r}">${pictureHtml(meta, {
      alt,
      sizes,
      eager,
    })}</div>`;
  });

  // {% photoWithPhone "wide.jpg", "phone.jpg", "alt", "<wide sizes>" %}
  // Two crops of one moment: phones held upright load the second file, every other
  // screen the first. For the opening photo, so it loads eagerly. Keep the media
  // query in step with .h-lead in site.css.
  eleventyConfig.addAsyncShortcode("photoWithPhone", async (file, phoneFile, alt, sizes) => {
    const meta = await processPhoto(file);
    const phone = await processPhoto(phoneFile);
    const sources = ["avif", "jpeg"]
      .map((f) => {
        const { width, height } = phone[f].at(-1);
        const srcset = phone[f].map((e) => e.srcset).join(", ");
        return `<source media="(max-width: 699px) and (orientation: portrait)" type="image/${f}" srcset="${srcset}" sizes="calc(100vw - 32px)" width="${width}" height="${height}">`;
      })
      .join("");
    const html = pictureHtml(meta, { alt, sizes, eager: true });
    return `<div class="ph" style="--r:${ratioOf(meta).toFixed(4)}">${html.replace("<picture>", `<picture>${sources}`)}</div>`;
  });

  // Open Graph image: 1200 x 630 crop of a page's lead photo. The filter returns
  // the URL right away; the files are written before the build finishes.
  const ogJobs = new Map();
  eleventyConfig.addFilter("ogImage", (file) => {
    const name = path.basename(file, path.extname(file));
    if (!ogJobs.has(file)) {
      ogJobs.set(
        file,
        Image(path.join(PHOTOS, file), {
          widths: [1200],
          formats: ["jpeg"],
          outputDir: OUT_IMG,
          urlPath: URL_IMG,
          sharpJpegOptions: { quality: 82, mozjpeg: true },
          transform: (sharp) => sharp.resize(1200, 630, { fit: "cover", position: "attention" }),
          filenameFormat: () => `og-${name}.jpg`,
        })
      );
    }
    return `${URL_IMG}og-${name}.jpg`;
  });
  eleventyConfig.on("eleventy.after", async ({ dir }) => {
    await Promise.all(ogJobs.values());
    pruneImages(dir.output);
  });

  eleventyConfig.addFilter("year", () => new Date().getFullYear());

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    templateFormats: ["njk", "md"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
}
