/**
 * Tilt карточек: rotateX/rotateY ±8° по курсору с spring-демпфированием
 * (lerp 0.12) и сбросом за 240 мс (ТЗ 5.3). Работает только на
 * (hover: hover) and (pointer: fine), отключается при reduce-motion;
 * без JS карточки просто стоят ровно.
 */

const MAX_DEG = 8;
const LERP = 0.12;
const RESET_MS = 240;

export function init(): void {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-tilt]"));
  if (cards.length === 0) return;

  for (const card of cards) {
    let frame = 0;
    let currentX = 0;
    let currentY = 0;
    let targetX = 0;
    let targetY = 0;
    let leaving = false;

    const paint = (): void => {
      frame = 0;
      currentX += (targetX - currentX) * LERP;
      currentY += (targetY - currentY) * LERP;

      const settled =
        Math.abs(targetX - currentX) < 0.05 && Math.abs(targetY - currentY) < 0.05;

      if (settled && leaving) {
        card.style.transform = "";
        card.classList.remove("is-tilted");
        currentX = 0;
        currentY = 0;
        return;
      }

      card.style.transform = `perspective(1000px) rotateX(${currentY.toFixed(2)}deg) rotateY(${currentX.toFixed(2)}deg)`;
      frame = window.requestAnimationFrame(paint);
    };

    const schedule = (): void => {
      if (frame) return;
      frame = window.requestAnimationFrame(paint);
    };

    card.addEventListener("pointerenter", () => {
      leaving = false;
      card.classList.add("is-tilted");
    });

    card.addEventListener(
      "pointermove",
      (event: PointerEvent) => {
        const rect = card.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;

        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        targetX = Math.max(-1, Math.min(1, x * 2)) * MAX_DEG;
        targetY = Math.max(-1, Math.min(1, y * 2)) * -MAX_DEG;
        leaving = false;
        schedule();
      },
      { passive: true },
    );

    const reset = (): void => {
      leaving = true;
      targetX = 0;
      targetY = 0;
      window.setTimeout(() => {
        if (leaving) schedule();
      }, RESET_MS / 4);
      schedule();
    };

    card.addEventListener("pointerleave", reset);
    card.addEventListener("blur", reset);
  }
}
