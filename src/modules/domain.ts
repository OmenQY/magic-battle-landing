/**
 * 04-domain — прогресс sticky-сцены.
 *
 * Скролл-прогресс внутри 200vh-трека пишется в `--p` (0..1) на сцене:
 * от него CSS считает масштаб постера (1.15 → 1.0), прозрачность кандзи
 * и подсказку. Три строки включаются по порогам прогресса. Без JS,
 * на узком экране и при prefers-reduced-motion остаётся статичный кадр
 * с уже видимым текстом — модуль просто не включает режим анимации.
 */
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const COMPACT_QUERY = "(max-width: 760px)";

/** Порог появления каждой строки в долях прогресса трека. */
const LINE_THRESHOLDS = [0.1, 0.34, 0.58];

export function init(): void {
  const track = document.querySelector<HTMLElement>("[data-domain-track]");
  if (!track) return;

  const section = track.closest<HTMLElement>(".domain");
  const stage = track.querySelector<HTMLElement>("[data-domain-stage]");
  const lines = Array.from(track.querySelectorAll<HTMLElement>("[data-domain-line]"));
  if (!section || !stage || lines.length === 0) return;

  const reduced = window.matchMedia(REDUCED_QUERY);
  const compact = window.matchMedia(COMPACT_QUERY);

  let frame = 0;
  let active = false;

  const render = (): void => {
    frame = 0;
    const rect = track.getBoundingClientRect();
    const distance = Math.max(1, rect.height - window.innerHeight);
    const progress = Math.min(1, Math.max(0, -rect.top / distance));

    stage.style.setProperty("--p", progress.toFixed(4));
    stage.classList.toggle("is-engaged", progress > 0.04);

    lines.forEach((line, index) => {
      const threshold = LINE_THRESHOLDS[index] ?? 0.58;
      line.classList.toggle("is-on", progress >= threshold);
    });
  };

  const requestRender = (): void => {
    if (!active || frame !== 0) return;
    frame = window.requestAnimationFrame(render);
  };

  const applyMode = (): void => {
    const isStatic = reduced.matches || compact.matches;

    if (isStatic) {
      section.classList.remove("is-enhanced");
      stage.style.setProperty("--p", "1");
      stage.classList.remove("is-engaged");
      lines.forEach((line) => line.classList.add("is-on"));
      return;
    }

    section.classList.add("is-enhanced");
    render();
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      active = entry?.isIntersecting ?? false;
      if (active) requestRender();
    },
    { rootMargin: "240px 0px" }
  );
  observer.observe(track);

  window.addEventListener("scroll", requestRender, { passive: true });
  window.addEventListener("resize", requestRender, { passive: true });
  reduced.addEventListener("change", applyMode);
  compact.addEventListener("change", applyMode);

  applyMode();
  render();
}
