/**
 * 07-story — подсветка таймлайна.
 *
 * Каждая глава получает .is-active, когда пересекает центральную полосу
 * вьюпорта; активная точка заливается красным, а линия-рельс «дорисовывается»
 * до неё через --story-progress (scaleY, только transform).
 * Без JS главы остаются читаемыми, линия — статичной.
 */

const CHAPTER_SELECTOR = "[data-story-chapter]";

export function init(): void {
  const timeline = document.querySelector<HTMLElement>("[data-story-timeline]");
  const chapters = Array.from(document.querySelectorAll<HTMLElement>(CHAPTER_SELECTOR));
  if (!timeline || chapters.length === 0) return;

  const rail = timeline.querySelector<HTMLElement>("[data-story-rail]");
  const visible = new Set<HTMLElement>();
  let activeChapter: HTMLElement | null = null;

  const setActive = (active: HTMLElement): void => {
    activeChapter = active;

    for (const chapter of chapters) {
      const isActive = chapter === active;
      chapter.classList.toggle("is-active", isActive);
      if (isActive) {
        chapter.setAttribute("aria-current", "step");
      } else {
        chapter.removeAttribute("aria-current");
      }
    }

    if (!rail) return;
    const marker = active.querySelector<HTMLElement>(".story__dot") ?? active;
    const timelineRect = timeline.getBoundingClientRect();
    const markerRect = marker.getBoundingClientRect();
    if (timelineRect.height <= 0) return;

    const center = markerRect.top + markerRect.height / 2;
    const progress = (center - timelineRect.top) / timelineRect.height;
    timeline.style.setProperty("--story-progress", Math.min(1, Math.max(0, progress)).toFixed(3));
  };

  setActive(chapters[0]);

  if (!("IntersectionObserver" in window)) return;

  const pickClosestToCenter = (): HTMLElement | null => {
    const middle = window.innerHeight / 2;
    let best: HTMLElement | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const chapter of visible) {
      const rect = chapter.getBoundingClientRect();
      const distance = Math.abs(rect.top + rect.height / 2 - middle);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = chapter;
      }
    }

    return best;
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!(entry.target instanceof HTMLElement)) continue;
        if (entry.isIntersecting) {
          visible.add(entry.target);
        } else {
          visible.delete(entry.target);
        }
      }

      const next = pickClosestToCenter();
      if (next && next !== activeChapter) setActive(next);
    },
    { rootMargin: "-42% 0px -42% 0px", threshold: 0 }
  );

  chapters.forEach((chapter) => observer.observe(chapter));

  window.addEventListener(
    "resize",
    () => {
      if (activeChapter) setActive(activeChapter);
    },
    { passive: true }
  );
}
