#!/usr/bin/env node
/**
 * Собирает index.html из src/shell.html + партиалов src/sections/*.html.
 *
 *   node scripts/assemble.mjs                 -> ./index.html (корень, для Vite)
 *   node scripts/assemble.mjs --out .preview/a -> .preview/a/index.html
 *
 * Партиалы — фрагменты HTML без <html>/<head>/<body>. Отсутствующий или
 * пустой партиал заменяется комментарием-заглушкой, сборка не падает.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const outTarget = arg("--out", ".");
const outFile = outTarget.endsWith(".html")
  ? resolve(root, outTarget)
  : resolve(root, outTarget, "index.html");

const shell = await readFile(join(root, "src/shell.html"), "utf8");
const manifest = JSON.parse(await readFile(join(root, "src/sections.json"), "utf8"));

const parts = [];
for (const section of manifest.sections) {
  const file = join(root, "src/sections", section.file);
  let html = "";
  try {
    html = await readFile(file, "utf8");
  } catch {
    html = `<!-- ${section.id}: партиал ${section.file} не найден -->`;
  }
  if (!html.trim() || html.includes("заглушка")) {
    parts.push(`<!-- ${section.id}: секция ещё не реализована -->`);
    continue;
  }
  parts.push(`<!-- ${section.id} -->\n${html.trim()}`);
}

const html = shell.replace("<!--SECTIONS_HTML-->", parts.join("\n\n"));
await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, html, "utf8");

const bytes = Buffer.byteLength(html, "utf8");
console.log(`assemble: ${outFile.replace(root + "/", "")} — ${(bytes / 1024).toFixed(1)} KB, секций: ${parts.length}`);
