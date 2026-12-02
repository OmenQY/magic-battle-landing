/**
 * ticker — бесконечная лента.
 * Скорость считается от ширины группы (одинаковая в px/s на любом экране),
 * анимация ставится на паузу, когда секция вне вьюпорта или вкладка скрыта.
 * Hover-пауза живёт в CSS.
 */

const PX_PER_SECOND = 86;
const MIN_DURATION = 16;

export function init(): void {
  const section = document.querySelector<HTMLElement>("#ticker");
  if (!section) return;

  const track = section.querySelector<HTMLElement>(".ticker__track");
  if (!track) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    section.classList.add("is-static");
    return;
  }

  const measure = (): void => {
    const group = track.querySelector<HTMLElement>(".ticker__group");
    if (!group) return;

    const width = group.getBoundingClientRect().width;
    if (width <= 0) return;

    const duration = Math.max(MIN_DURATION, width / PX_PER_SECOND);
    section.style.setProperty("--ticker-duration", `${duration.toFixed(2)}s`);
  };

  measure();
  window.addEventListener("resize", measure, { passive: true });

  if (document.fonts) {
    void document.fonts.ready.then(() => measure());
  }

  let offscreen = false;
  let hidden = document.hidden;

  const sync = (): void => {
    section.classList.toggle("is-paused", offscreen || hidden);
  };

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) offscreen = !entry.isIntersecting;
        sync();
      },
      { rootMargin: "120px 0px" }
    );
    observer.observe(section);
  }

  document.addEventListener("visibilitychange", () => {
    hidden = document.hidden;
    sync();
  });
}
