/**
 * 09-cta — год в футере и лёгкий параллакс постера-фона.
 * Параллакс только для точного указателя и без reduce-motion.
 */

export function init(): void {
  const yearNode = document.querySelector<HTMLElement>("[data-cta-year]");
  if (yearNode) {
    yearNode.textContent = String(new Date().getFullYear());
  }

  const section = document.querySelector<HTMLElement>(".cta");
  const poster = section?.querySelector<HTMLElement>("[data-cta-poster]");
  if (!section || !poster) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  if (reduceMotion || !finePointer) return;

  let frame = 0;
  let shiftX = 0;
  let shiftY = 0;

  const apply = (): void => {
    frame = 0;
    poster.style.setProperty("--cta-px", shiftX.toFixed(3));
    poster.style.setProperty("--cta-py", shiftY.toFixed(3));
  };

  section.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      const rect = section.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      shiftX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
      shiftY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
      if (!frame) frame = window.requestAnimationFrame(apply);
    },
    { passive: true }
  );

  section.addEventListener("pointerleave", () => {
    shiftX = 0;
    shiftY = 0;
    apply();
  });
}
