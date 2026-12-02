/**
 * hero — скролл-параллакс постера и лёгкий pointer-tilt.
 * Полностью отключается при prefers-reduced-motion; без JS постер
 * просто стоит ровно (CSS-фолбэк 0px).
 */

const MAX_PARALLAX = 110;
const TILT_X = 4;
const TILT_Y = 3;

export function init(): void {
  const hero = document.querySelector<HTMLElement>("#hero");
  if (!hero) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // на узких экранах постер и так стоит вплотную к подсказке скролла —
  // параллакс только наезжал бы на неё
  if (!window.matchMedia("(min-width: 981px)").matches) return;

  initParallax(hero);
  initPointerTilt(hero);
}

function initParallax(hero: HTMLElement): void {
  const poster = hero.querySelector<HTMLElement>(".hero__poster[data-parallax]");
  if (!poster) return;

  const parsed = Number.parseFloat(poster.dataset.parallax ?? "0.15");
  const strength = Number.isFinite(parsed) ? parsed : 0.15;
  let frame = 0;

  const update = (): void => {
    frame = 0;
    const shift = Math.min(Math.max(window.scrollY * strength, 0), MAX_PARALLAX);
    poster.style.setProperty("--parallax-y", `${shift.toFixed(2)}px`);
  };

  const onScroll = (): void => {
    if (frame) return;
    frame = window.requestAnimationFrame(update);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  update();
}

function initPointerTilt(hero: HTMLElement): void {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  const poster = hero.querySelector<HTMLElement>(".hero__poster");
  const tilt = hero.querySelector<HTMLElement>("[data-hero-tilt]");
  if (!poster || !tilt) return;

  let frame = 0;
  let nextX = 0;
  let nextY = 0;

  const paint = (): void => {
    frame = 0;
    tilt.style.setProperty("--tilt-x", nextX.toFixed(2));
    tilt.style.setProperty("--tilt-y", nextY.toFixed(2));
  };

  const schedule = (): void => {
    if (frame) return;
    frame = window.requestAnimationFrame(paint);
  };

  poster.addEventListener("pointermove", (event: PointerEvent) => {
    const rect = poster.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    nextX = Math.max(-1, Math.min(1, x * 2)) * TILT_X;
    nextY = Math.max(-1, Math.min(1, y * 2)) * TILT_Y;
    // ±12px параллакса постера от мыши (ТЗ 5.1) — тот же кадр, что и tilt
    poster.style.setProperty("--pointer-x", `${(x * 24).toFixed(1)}px`);
    poster.style.setProperty("--pointer-y", `${(y * 24).toFixed(1)}px`);
    schedule();
  });

  poster.addEventListener("pointerleave", () => {
    nextX = 0;
    nextY = 0;
    poster.style.setProperty("--pointer-x", "0px");
    poster.style.setProperty("--pointer-y", "0px");
    schedule();
  });
}
