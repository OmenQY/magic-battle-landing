/**
 * 05-techniques — данные карточек и выбор техники для дуэли.
 *
 * Цифры (урон, цена, раунд) берутся из characters.json и подставляются
 * в разметку. Без JS карточки уже содержат статичные значения и раскрыты;
 * модуль лишь включает аккордеон и запоминает выбранную технику.
 */
import data from "../data/characters.json";

interface Technique {
  id: string;
  name: string;
  damage: [number, number];
  cost: number;
  minRound: number;
  note: string;
}

export const PICK_KEY = "cursed.technique";

const techniques: Technique[] = data.techniques.map((item) => ({
  id: item.id,
  name: item.name,
  damage: [item.damage[0], item.damage[1]],
  cost: item.cost,
  minRound: item.minRound,
  note: item.note,
}));
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

function findTechnique(id: string | undefined): Technique | undefined {
  if (!id) return undefined;
  return techniques.find((technique) => technique.id === id);
}

function formatRound(minRound: number): string {
  return minRound > 1 ? `со ${minRound}-го` : "с 1-го";
}

/** Подставляет реальные числа из JSON вместо статичных дублей в разметке. */
function hydrateCards(): void {
  for (const card of document.querySelectorAll<HTMLElement>("[data-tech]")) {
    const technique = findTechnique(card.dataset.tech);
    if (!technique) continue;

    const damage = `${technique.damage[0]}–${technique.damage[1]}`;

    card.querySelectorAll<HTMLElement>("[data-tech-damage]").forEach((node) => {
      node.textContent = damage;
    });
    card.querySelectorAll<HTMLElement>("[data-tech-cost]").forEach((node) => {
      node.textContent = String(technique.cost);
    });
    card.querySelectorAll<HTMLElement>("[data-tech-round]").forEach((node) => {
      node.textContent = formatRound(technique.minRound);
    });

    const badge = card.querySelector<HTMLElement>(".tech-card__badge");
    if (badge) {
      badge.textContent = `со ${technique.minRound} раунда`;
      badge.hidden = technique.minRound <= 1;
    }

    const note = card.querySelector<HTMLElement>("[data-tech-note]");
    if (note) note.textContent = technique.note;
  }
}

interface AccordionEntry {
  toggle: HTMLButtonElement;
  panel: HTMLElement;
  card: HTMLElement;
}

function setExpanded(entry: AccordionEntry, open: boolean): void {
  entry.toggle.setAttribute("aria-expanded", String(open));
  entry.panel.hidden = !open;
  entry.card.classList.toggle("is-open", open);
}

/** Аккордеон: одна открытая карточка, управление с клавиатуры, Escape. */
function initAccordions(): void {
  const entries: AccordionEntry[] = [];

  for (const toggle of document.querySelectorAll<HTMLButtonElement>("[data-tech-toggle]")) {
    const panelId = toggle.getAttribute("aria-controls");
    const panel = panelId ? document.getElementById(panelId) : null;
    const card = toggle.closest<HTMLElement>(".tech-card");
    if (!panel || !card) continue;

    entries.push({ toggle, panel, card });
    setExpanded({ toggle, panel, card }, false);

    toggle.addEventListener("click", () => {
      const isOpen = toggle.getAttribute("aria-expanded") === "true";

      if (!isOpen) {
        for (const entry of entries) {
          if (entry.toggle !== toggle) setExpanded(entry, false);
        }
      }

      setExpanded({ toggle, panel, card }, !isOpen);
    });
  }

  const section = document.querySelector<HTMLElement>(".techniques");
  section?.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const openEntry = entries.find((entry) => entry.toggle.getAttribute("aria-expanded") === "true");
    if (!openEntry) return;
    setExpanded(openEntry, false);
    openEntry.toggle.focus();
  });
}

function readPick(): string | null {
  try {
    return window.localStorage.getItem(PICK_KEY);
  } catch {
    return null;
  }
}

function writePick(id: string): void {
  try {
    window.localStorage.setItem(PICK_KEY, id);
  } catch {
    /* приватный режим: выбор не сохранится, дуэль всё равно узнает id. */
  }
}

/** Отмечает выбранную карточку и обновляет подписи кнопок. */
function markPick(id: string | null): void {
  for (const card of document.querySelectorAll<HTMLElement>("[data-tech]")) {
    const picked = card.dataset.tech === id;
    card.classList.toggle("is-picked", picked);
    card.dataset.picked = String(picked);
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-tech-pick]")) {
    const picked = button.dataset.techPick === id;
    button.dataset.picked = String(picked);
    button.setAttribute("aria-pressed", String(picked));
    button.textContent = picked ? "Выбрано ✓" : "Выбрать для дуэли";
  }
}

function initPicks(): void {
  const stored = readPick();
  markPick(stored && findTechnique(stored) ? stored : null);

  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-tech-pick]")) {
    button.addEventListener("click", () => {
      const technique = findTechnique(button.dataset.techPick);
      if (!technique) return;

      writePick(technique.id);
      markPick(technique.id);
      window.dispatchEvent(new CustomEvent<string>("cursed:technique", { detail: technique.id }));

      const battle = document.getElementById("battle");
      battle?.scrollIntoView({
        behavior: reduced.matches ? "auto" : "smooth",
        block: "start",
      });
      battle?.setAttribute("tabindex", "-1");
      battle?.focus({ preventScroll: true });
    });
  }
}

export function init(): void {
  hydrateCards();
  initAccordions();
  initPicks();
}
