/**
 * roster — фильтры по роли, счётчик и «прожектор» за курсором.
 * Фильтрация работает по data-role карточки; роль hero в данных
 * (Годзё) попадает и в «Наставники», и в «Все».
 */

type Filter = "all" | "student" | "mentor" | "antagonist";

const FILTERS: readonly Filter[] = ["all", "student", "mentor", "antagonist"];

function isFilter(value: string | undefined): value is Filter {
  return value !== undefined && (FILTERS as readonly string[]).includes(value);
}

export function init(): void {
  const section = document.querySelector<HTMLElement>("#roster");
  if (!section) return;

  const grid = section.querySelector<HTMLElement>("[data-roster-grid]");
  const count = section.querySelector<HTMLElement>("[data-roster-count]");
  const buttons = Array.from(section.querySelectorAll<HTMLButtonElement>("[data-filter]"));
  if (!grid || buttons.length === 0) return;

  const cards = Array.from(grid.querySelectorAll<HTMLElement>(".roster__card"));
  if (cards.length === 0) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const apply = (filter: Filter): void => {
    let visible = 0;

    for (const card of cards) {
      const roles = (card.dataset.role ?? "").split(/\s+/);
      const matches =
        filter === "all" ||
        roles.includes(filter) ||
        (filter === "mentor" && roles.includes("hero"));

      card.hidden = !matches;
      if (!matches) continue;

      visible += 1;
      // перезапуск анимации появления при каждой смене фильтра
      card.classList.remove("is-in");
      void card.offsetWidth;
      card.classList.add("is-in");
    }

    if (count) count.textContent = `Показано ${visible} из ${cards.length}`;

    for (const button of buttons) {
      const active = button.dataset.filter === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }

    if (grid.scrollWidth > grid.clientWidth + 1) {
      grid.scrollTo({
        left: 0,
        behavior: reduceMotion.matches ? "auto" : "smooth",
      });
    }
  };

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const value = button.dataset.filter;
      if (isFilter(value)) apply(value);
    });

    button.addEventListener("keydown", (event: KeyboardEvent) => {
      const current = buttons.indexOf(button);
      let next = current;

      if (event.key === "ArrowRight") next = (current + 1) % buttons.length;
      else if (event.key === "ArrowLeft") next = (current - 1 + buttons.length) % buttons.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = buttons.length - 1;
      else return;

      event.preventDefault();
      buttons[next].focus();
    });
  }

  initSpotlight(cards);
}

/** Радиальный «прожектор» следует за курсором через CSS-переменные. */
function initSpotlight(cards: HTMLElement[]): void {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  for (const card of cards) {
    let frame = 0;
    let x = 0;
    let y = 0;

    const paint = (): void => {
      frame = 0;
      card.style.setProperty("--spot-x", `${x.toFixed(1)}px`);
      card.style.setProperty("--spot-y", `${y.toFixed(1)}px`);
    };

    card.addEventListener("pointermove", (event: PointerEvent) => {
      const rect = card.getBoundingClientRect();
      x = event.clientX - rect.left;
      y = event.clientY - rect.top;
      if (frame) return;
      frame = window.requestAnimationFrame(paint);
    });
  }
}
