#!/usr/bin/env node
/**
 * Скриншоты страницы для визуальной приёмки через headless Microsoft Edge
 * (Chrome/Chromium тоже подхватываются).
 *
 *   node scripts/shoot.mjs http://localhost:4310 [--out .preview/shots]
 *
 * Снимает по кадру на якорь (#hero, #roster, …) в двух ширинах: 1440 и 390.
 * Edge после записи кадра не выходит сам — процесс гасится по готовому файлу.
 */
import { spawn, execFile } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { mkdir, access } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const CANDIDATES = [
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
];

const url = process.argv[2] ?? "http://localhost:4310";
const outArg = process.argv.indexOf("--out");
const outDir = resolve(root, outArg > -1 ? process.argv[outArg + 1] : ".preview/shots");

const anchors = ["hero", "ticker", "roster", "domain", "techniques", "battle", "story", "gallery", "cta"];
const tall = process.argv.includes("--tall");
const sizes = tall
  ? [
      { name: "tall-desktop", width: 1440, height: 1800 },
      { name: "tall-mobile", width: 390, height: 1400 },
    ]
  : [
      { name: "desktop", width: 1440, height: 900 },
      { name: "mobile", width: 390, height: 844 },
    ];

let browser = null;
for (const candidate of CANDIDATES) {
  try {
    await access(candidate);
    browser = candidate;
    break;
  } catch (error) {
    console.error(`shoot: нет доступа ${candidate} (${error.code ?? error})`);
  }
}
if (!browser) {
  console.error("shoot: не найден Edge/Chrome для скриншотов");
  process.exit(1);
}

await mkdir(join(root, ".tmp"), { recursive: true });
await mkdir(outDir, { recursive: true });

const killBrowser = () =>
  new Promise((done) => execFile("pkill", ["-f", "Microsoft Edge.*--headless"], () => done()));

/** Запускает браузер, ждёт появления файла, гасит процесс. */
function shootOne(file, size, anchor) {
  if (existsSync(file)) rmSync(file);
  const profile = join(root, `.tmp/edge-${size.name}-${anchor}`);
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-crash-reporter",
    "--disable-features=Crashpad",
    `--user-data-dir=${profile}`,
    "--hide-scrollbars",
    "--force-prefers-reduced-motion",
    "--force-device-scale-factor=1",
    `--window-size=${size.width},${size.height}`,
    `--screenshot=${file}`,
    "--virtual-time-budget=5000",
    `${url}/#${anchor}`,
  ];
  const child = spawn(browser, args, { stdio: "ignore", detached: true });
  return new Promise((resolvePromise) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (existsSync(file)) {
        clearInterval(timer);
        void killBrowser().then(() => resolvePromise(true));
      } else if (Date.now() - started > 25000) {
        clearInterval(timer);
        void killBrowser().then(() => resolvePromise(false));
      }
    }, 200);
  });
}

const shots = [];
for (const size of sizes) {
  for (const anchor of anchors) {
    const file = join(outDir, `${size.name}-${anchor}.png`);
    const done = await shootOne(file, size, anchor);
    if (done) shots.push(file.replace(root + "/", ""));
    else console.error(`shoot: таймаут ${size.name}/${anchor}`);
  }
}

console.log(`shoot: ${shots.length} кадров в ${outDir.replace(root + "/", "")}`);
for (const shot of shots) console.log(`  · ${shot}`);
