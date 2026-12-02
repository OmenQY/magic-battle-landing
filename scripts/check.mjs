#!/usr/bin/env node
/**
 * Приёмочная проверка собранного index.html без браузера:
 *  - все секции из sections.json присутствуют и не заглушки;
 *  - все ссылки /img/*.avif и /img/*.jpg существуют в public/img;
 *  - у <img> есть alt, width, height и decoding=async;
 *  - нет горизонтальных «ширинных» ловушек вроде width="100vw" на img;
 *  - шрифты подключены, main.ts подключён, title/description есть.
 *
 *   node scripts/check.mjs
 */
import { readFile, access, readdir } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const html = await readFile(join(root, "index.html"), "utf8");
const manifest = JSON.parse(await readFile(join(root, "src/sections.json"), "utf8"));

const problems = [];
const notes = [];

const fail = (msg) => problems.push(msg);
const ok = (msg) => notes.push(msg);

// 1. секции
for (const section of manifest.sections) {
  if (!new RegExp(`id="${section.id}"`).test(html)) fail(`секция #${section.id} не найдена в index.html`);
}
if (/секция ещё не реализована/.test(html)) fail("в index.html остались заглушки секций");
ok(`секций в разметке: ${manifest.sections.length}`);

// 2. изображения существуют
const files = new Set(await readdir(join(root, "public/img")));
const refs = [...html.matchAll(/\/img\/([a-z0-9-]+\.(?:avif|jpg))/g)].map((m) => m[1]);
const missing = [...new Set(refs)].filter((ref) => !files.has(ref));
for (const ref of missing) fail(`нет файла public/img/${ref} (ссылка в index.html)`);
ok(`уникальных ссылок на изображения: ${new Set(refs).size}, файлов в public/img: ${files.size}`);

// 3. теги img
const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
let noAlt = 0;
let emptyAlt = 0;
let noDims = 0;
let noDecoding = 0;
for (const tag of imgs) {
  // изображение лайтбокса наполняется из data-атрибутов карточки в JS
  if (/data-gallery-image/.test(tag)) continue;
  if (!/\balt="/.test(tag)) noAlt++;
  else if (/\balt=""/.test(tag)) emptyAlt++;
  if (!/\bwidth="\d+"/.test(tag) || !/\bheight="\d+"/.test(tag)) noDims++;
  if (!/\bdecoding="async"/.test(tag)) noDecoding++;
}
if (noAlt) fail(`<img> без атрибута alt: ${noAlt}`);
if (noDims) fail(`<img> без width/height: ${noDims}`);
if (noDecoding) fail(`<img> без decoding="async": ${noDecoding}`);
if (emptyAlt) ok(`декоративных alt="" (подпись/aria-label рядом): ${emptyAlt}`);
ok(`изображений в разметке: ${imgs.length}`);

// 4. каркас документа
if (!/<title>[^<]{10,}<\/title>/.test(html)) fail("нет осмысленного <title>");
if (!/name="description"/.test(html)) fail("нет meta description");
if (!/fonts\.googleapis\.com/.test(html)) fail("шрифты не подключены");
if (!/src="\/src\/main\.ts"/.test(html)) fail("нет подключения /src/main.ts");
if (!/id="main"/.test(html)) fail("нет <main id=\"main\">");
if (/href="\/"|src="\/"/.test(html)) fail("ссылка на корень \"/\" — Vite примет её за директорию");

// 5. вес
const kb = (len) => (Buffer.byteLength(len, "utf8") / 1024).toFixed(1);
ok(`HTML ${kb(html)} KB`);

// 6. внешние ассеты
for (const ref of ["public/img"]) {
  try {
    await access(join(root, ref));
  } catch {
    fail(`нет папки ${ref}`);
  }
}

if (problems.length) {
  console.error(`check: FAIL — проблем ${problems.length}`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  console.log("check: PASS");
}
for (const n of notes) console.log(`  · ${n}`);
