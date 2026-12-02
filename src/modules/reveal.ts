/**
 * Появление блоков: [data-reveal] получает .is-visible при первом
 * пересечении вьюпорта. Задержка — по индексу внутри родителя
 * (data-reveal-group), максимум 8 шагов.
 */
const MAX_STAGGER = 8;

export function initReveal(): void {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
  if (nodes.length === 0) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) {
    nodes.forEach((node) => node.classList.add("is-visible"));
    return;
  }

  const groups = new Map<HTMLElement, number>();
  nodes.forEach((node) => {
    const parent = (node.closest("[data-reveal-group]") as HTMLElement | null) ?? document.body;
    const index = groups.get(parent) ?? 0;
    groups.set(parent, index + 1);
    node.style.setProperty("--reveal-delay", String(Math.min(index, MAX_STAGGER)));
  });

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.15 }
  );

  nodes.forEach((node) => observer.observe(node));
}
