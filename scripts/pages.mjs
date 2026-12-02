#!/usr/bin/env node
/**
 * Готовит сборку для GitHub Pages (сайт живёт по подпути /<repo>/).
 * Абсолютные пути /img/, /assets/, /favicon.svg переписываются в относительные,
 * иначе на username.github.io/repo/ всё отдаёт 404.
 *
 *   node scripts/pages.mjs           # dist -> .pages
 */
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "dist");
const OUT = path.join(ROOT, ".pages");

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await cp(SRC, OUT, { recursive: true });

const html = await readFile(path.join(OUT, "index.html"), "utf8");
const nextHtml = html
  .replaceAll("/img/", "img/")
  .replaceAll("/assets/", "assets/")
  .replaceAll("/favicon.svg", "favicon.svg");
await writeFile(path.join(OUT, "index.html"), nextHtml);

const assetsDir = path.join(OUT, "assets");
let cssFiles = 0;
for (const file of await readdir(assetsDir)) {
  if (!file.endsWith(".css")) continue;
  const full = path.join(assetsDir, file);
  const css = await readFile(full, "utf8");
  const next = css.replaceAll("url(/img/", "url(../img/").replaceAll('url("/img/', 'url("../img/');
  if (next !== css) {
    await writeFile(full, next);
    cssFiles++;
  }
}

const absoluteLeft = /(?:src|href|srcset)="\/(?!\/)/.test(nextHtml);
console.log(`.pages: html ${(nextHtml.length / 1024).toFixed(1)} KB, css rewritten: ${cssFiles}`);
if (absoluteLeft) {
  console.error("ОШИБКА: в HTML остались абсолютные пути");
  process.exit(1);
}
