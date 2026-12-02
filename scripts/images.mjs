#!/usr/bin/env node
/**
 * Готовит изображения для страницы: images/*.jpeg -> public/img/<slug>.(avif|jpg)
 * и src/data/img.json с реальными размерами (для width/height в разметке).
 *
 *   node scripts/images.mjs
 *
 * Использует встроенный в macOS sips: AVIF q55, JPEG q78. Без зависимостей.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readdir, writeFile, mkdir, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(root, "images");
const outDir = join(root, "public/img");

/** Имя файла в images/ -> слаг в URL. Дубликаты не нужны. */
const MAP = {
  "gojo.jpeg": "gojo",
  "Jujutsu Kaisen ★.jpeg": "gojo-close",
  "Jujutsu Kaisen ★ (1).jpeg": "geto-blue",
  "Jujutsu Kaisen ★ (2).jpeg": "nanami-red",
  "Jujutsu Kaisen ★ (3).jpeg": "inumaki",
  "Jujutsu Kaisen ★ (4).jpeg": "itadori-red",
  "Итадори постер.jpeg": "itadori-dark",
  "_.jpeg": "megumi",
  "_ (1).jpeg": "nanami-coat",
  "_ (2).jpeg": "duo-red",
  "_ (3).jpeg": "nobara",
  "_ (4).jpeg": "reserve-1",
  "YUJI ITADORI SMILE😊.jpeg": "itadori-smile",
  "1129066569111355960.jpeg": "geto-yellow",
  "728175833498574984.jpeg": "gojo-full",
  "Gojo Satoru 🩵 • Which one is your favourite_….jpeg": "gojo-alt",
  "𝐆𝐨𝐣𝐨 𝐬𝐚𝐭𝐨𝐮𝐫.jpeg": "gojo-alt2",
  // дубликат _ (3).jpeg — в страницу не идёт
  "This wallpaper there friendship and bond 🥰#viral #wallpapers #anime #gojo.jpeg": null,
};

const dims = async (file) => {
  const { stdout } = await run("sips", ["-g", "pixelWidth", "-g", "pixelHeight", file]);
  const w = Number(stdout.match(/pixelWidth:\s*(\d+)/)?.[1]);
  const h = Number(stdout.match(/pixelHeight:\s*(\d+)/)?.[1]);
  return { w, h };
};

const kb = async (file) => Math.round((await stat(file)).size / 1024);

await mkdir(outDir, { recursive: true });

const files = await readdir(srcDir);
const report = [];
const index = [];

for (const [name, slug] of Object.entries(MAP)) {
  if (!slug) continue;
  if (!files.includes(name)) {
    console.warn(`images: пропущено, файла нет — ${name}`);
    continue;
  }
  const src = join(srcDir, name);
  const jpg = join(outDir, `${slug}.jpg`);
  const avif = join(outDir, `${slug}.avif`);
  const { w, h } = await dims(src);

  await run("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "78", src, "--out", jpg]);
  await run("sips", ["-s", "format", "avif", "-s", "formatOptions", "55", src, "--out", avif]);

  index.push({ slug, w, h });
  report.push({ slug, w, h, jpg: await kb(jpg), avif: await kb(avif) });
}

await writeFile(join(root, "src/data/img.json"), JSON.stringify(index, null, 2) + "\n", "utf8");

const total = report.reduce((s, r) => s + r.avif, 0);
console.table(report);
console.log(
  `images: ${report.length} постеров, AVIF суммарно ${total} KB (всего с JPEG ${report.reduce(
    (s, r) => s + r.avif + r.jpg,
    0
  )} KB)`
);
