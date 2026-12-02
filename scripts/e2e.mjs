#!/usr/bin/env node
/**
 * Интерактивный E2E-прогон через Chrome DevTools Protocol в headless Edge.
 *
 *   node scripts/e2e.mjs http://localhost:4310
 *
 * Кликает звук, стреляет техникой в бою, открывает лайтбокс, листает
 * стрелками, проверяет overflow на 390 px и считает ошибки консоли.
 * Результат — JSON в stdout (exit 0 = всё прошло).
 */
import { spawn, execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const url = process.argv[2] ?? "http://localhost:4310";
const port = 9333;
const browserPath = "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";
const profile = join(root, ".tmp/edge-e2e");
const shotsDir = join(root, ".preview/e2e");

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

await mkdir(profile, { recursive: true });
await mkdir(shotsDir, { recursive: true });
await rm(profile, { recursive: true, force: true });

const child = spawn(
  browserPath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-crash-reporter",
    "--disable-features=Crashpad",
    `--user-data-dir=${profile}`,
    `--remote-debugging-port=${port}`,
    "--hide-scrollbars",
    "--window-size=1440,900",
    "about:blank",
  ],
  { stdio: "ignore", detached: true },
);

const kill = async () => {
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    /* уже мёртв */
  }
  await new Promise((done) => execFile("pkill", ["-f", `edge-e2e`], () => done()));
};

let debugUrl = null;
for (let attempt = 0; attempt < 60 && !debugUrl; attempt += 1) {
  try {
    const response = await fetch(`http://localhost:${port}/json/version`);
    const body = await response.json();
    debugUrl = body.webSocketDebuggerUrl;
  } catch {
    await sleep(200);
  }
}
if (!debugUrl) {
  console.error("e2e: DevTools не поднялся");
  await kill();
  process.exit(2);
}

const ws = new WebSocket(debugUrl);
await new Promise((ok, fail) => {
  ws.onopen = ok;
  ws.onerror = (event) => fail(new Error(String(event.message ?? "ws error")));
});

let nextId = 0;
const pending = new Map();
const consoleErrors = [];
const pageExceptions = [];

ws.onmessage = (event) => {
  const message = JSON.parse(event.data ?? "{}");
  if (message.id && pending.has(message.id)) {
    const { ok, fail } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) fail(new Error(message.error.message));
    else ok(message.result);
    return;
  }
  if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
    consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(" "));
  }
  if (message.method === "Runtime.exceptionThrown") {
    pageExceptions.push(message.params.exceptionDetails.text ?? "exception");
  }
};

function send(method, params = {}, sessionId) {
  const id = (nextId += 1);
  return new Promise((ok, fail) => {
    pending.set(id, { ok, fail });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
const page = (method, params = {}) => send(method, params, sessionId);

await page("Page.enable");
await page("Runtime.enable");
await page("Emulation.setDeviceMetricsOverride", {
  width: 1440,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
});
await page("Page.navigate", { url });
await sleep(1500);

const evaluate = async (expression) => {
  const result = await page("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
};

const shot = async (name) => {
  const { data } = await page("Page.captureScreenshot", { format: "png" });
  await writeFile(join(shotsDir, `${name}.png`), Buffer.from(data, "base64"));
  return `.preview/e2e/${name}.png`;
};

const results = [];
const check = (name, value, expected = true) => {
  const pass = expected === true ? Boolean(value) : value === expected;
  results.push({ check: name, pass, value });
  return pass;
};

/* --- разметка --- */
check("9 секций", await evaluate(`document.querySelectorAll("main > section").length`), 9);

// прокрутка колесом по всей странице: догружает lazy-картинки и запускает reveal
await evaluate(`(async () => {
  document.documentElement.style.scrollBehavior = "auto";
  const step = Math.round(window.innerHeight * 0.6);
  const total = document.documentElement.scrollHeight;
  for (let y = 0; y < total; y += step) {
    window.scrollTo({ top: y, behavior: "instant" });
    await new Promise((done) => setTimeout(done, 180));
  }
  window.scrollTo({ top: total, behavior: "instant" });
  await new Promise((done) => setTimeout(done, 300));
  window.scrollTo({ top: 0, behavior: "instant" });
  await new Promise((done) => setTimeout(done, 300));
  return total;
})()`);
check(
  "все картинки загрузились",
  await evaluate(
    `[...document.images].filter((img) => img.getAttribute("src") && img.src).every((img) => img.complete && img.naturalWidth > 0)`,
  ),
);
await sleep(500); // наблюдатели IntersectionObserver срабатывают не мгновенно
const revealStats = await evaluate(`(() => {
  const all = [...document.querySelectorAll("[data-reveal]")];
  const visible = all.filter((el) => el.classList.contains("is-visible"));
  return {
    visible: visible.length,
    total: all.length,
    hidden: all.filter((el) => !el.classList.contains("is-visible")).map((el) => el.className).slice(0, 6)
  };
})()`);
check("reveal: все блоки появились", revealStats.visible === revealStats.total, true);

/* --- звук --- */
await evaluate(`document.querySelector("[data-sound-toggle]")?.click()`);
await sleep(300);
check(
  "звук включился",
  await evaluate(`document.querySelector("[data-sound-toggle]")?.getAttribute("aria-pressed")`),
  "true",
);
check("localStorage cursed.sound = on", await evaluate(`localStorage.getItem("cursed.sound")`), "on");
await evaluate(`document.querySelector("[data-sound-toggle]")?.click()`);
await sleep(250);
check(
  "звук выключился и запомнился",
  await evaluate(`localStorage.getItem("cursed.sound")`),
  "off",
);

/* --- домен: скроллителлинг --- */
await evaluate(`(() => {
  document.documentElement.style.scrollBehavior = "auto";
  const section = document.querySelector("#domain");
  const rect = section.getBoundingClientRect();
  window.scrollTo({ top: window.scrollY + rect.top + rect.height * 0.45, behavior: "instant" });
})()`);
await sleep(900);
const domainActive = await evaluate(`document.querySelectorAll(".domain__line.is-on").length`);
check("домен: активная строка есть", domainActive > 0, true);

/* --- бой --- */
await evaluate(`document.querySelector("#battle")?.scrollIntoView({ block: "center" })`);
await sleep(600);
const battleBefore = await evaluate(`({
  hp: [...document.querySelectorAll("[data-hp]")].map((el) => el.textContent.trim()),
  techs: document.querySelectorAll("[data-tech-buttons] .tech-btn").length,
  enabled: [...document.querySelectorAll("[data-tech-buttons] .tech-btn")].filter((b) => !b.disabled).length
})`);
check("в бою 4 техники", battleBefore.techs, 4);

await evaluate(`[...document.querySelectorAll("[data-tech-buttons] .tech-btn")].find((b) => !b.disabled)?.click()`);
await sleep(1200);
const battleAfter = await evaluate(`({
  hp: [...document.querySelectorAll("[data-hp]")].map((el) => el.textContent.trim()),
  log: document.querySelectorAll("[data-log] li").length,
  round: document.querySelector("[data-round]")?.textContent?.trim()
})`);
check("HP изменился после техники", battleAfter.hp.join(",") !== battleBefore.hp.join(","), true);
check("лог боя пополнился", battleAfter.log > 0, true);
await shot("battle-after-hit");

/* --- изображения галереи: реально видимые пиксели (а не пустой AVIF) --- */
const posterCheck = await evaluate(`(() => {
  const canvases = [];
  const broken = [];
  const images = [...document.querySelectorAll(".gallery__media img")];
  for (const img of images) {
    if (!img.complete || img.naturalWidth === 0) {
      broken.push(img.getAttribute("src"));
      continue;
    }
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 32;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, 24, 32);
    const data = ctx.getImageData(0, 0, 24, 32).data;
    let visiblePixels = 0;
    for (let index = 3; index < data.length; index += 4) {
      if (data[index] > 8) visiblePixels += 1;
    }
    canvases.push(visiblePixels);
    if (visiblePixels < 24 * 32 * 0.5) broken.push(img.getAttribute("src"));
  }
  return { count: images.length, broken };
})()`);
check("17 постеров в галерее", posterCheck.count, 17);
check("все AVIF декодируются в видимый кадр", posterCheck.broken.length, 0);

/* --- галерея --- */
await evaluate(`document.querySelector("#gallery")?.scrollIntoView({ block: "center" })`);
await evaluate(`document.querySelector("#gallery")?.scrollIntoView({ block: "center" })`);
await sleep(500);
await evaluate(`document.querySelector("[data-gallery-open]")?.click()`);
await sleep(700);
check("лайтбокс открылся", await evaluate(`document.querySelector("[data-gallery-dialog]")?.open`));
const counter1 = await evaluate(
  `[document.querySelector("[data-gallery-index]")?.textContent, document.querySelector("[data-gallery-total]")?.textContent].join("/")`,
);
await shot("lightbox");
await page("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
await page("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
await sleep(600);
const counter2 = await evaluate(
  `[document.querySelector("[data-gallery-index]")?.textContent, document.querySelector("[data-gallery-total]")?.textContent].join("/")`,
);
check("стрелка листает галерею", counter1 !== counter2, true);
await page("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
await page("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
await sleep(600);
check("Escape закрыл лайтбокс", await evaluate(`document.querySelector("[data-gallery-dialog]")?.open`), false);

/* --- мобильная ширина: горизонтальный скролл --- */
await page("Emulation.setDeviceMetricsOverride", {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
});
await sleep(700);
const overflow = await evaluate(`({
  scrollWidth: document.documentElement.scrollWidth,
  innerWidth: window.innerWidth,
  wide: [...document.querySelectorAll("body *")].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && (r.right > window.innerWidth + 2 || r.left < -2);
  }).slice(0, 8).map((el) => el.className || el.tagName)
})`);
check("нет горизонтального скролла на 390", overflow.scrollWidth <= overflow.innerWidth + 1, true);
await shot("mobile-top");

/* --- ошибки консоли --- */
check("нет ошибок консоли", consoleErrors.length, 0);
check("нет исключений", pageExceptions.length, 0);

const failed = results.filter((item) => !item.pass);
console.log(
  JSON.stringify(
    {
      ok: failed.length === 0,
      passed: results.length - failed.length,
      failed,
      consoleErrors,
      pageExceptions,
      shots: ["battle-after-hit", "lightbox", "mobile-top"],
      overflow,
      revealStats,
    },
    null,
    2,
  ),
);

await kill();
process.exit(failed.length === 0 ? 0 : 1);
