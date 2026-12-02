/**
 * 06-battle — дуэль Годзё против Гэто на три раунда.
 *
 * Все цифры техник берутся из characters.json. Случайность живёт только
 * здесь (Math.random): бросок урона, уклонение и выбор техники Гэто.
 * Без JS секция показывает статичные полосы и пустой блок техник —
 * это честный fallback, а не сломанная кнопка.
 */
import data from "../data/characters.json";
import { blip } from "./ui";

interface Technique {
  id: string;
  name: string;
  damage: [number, number];
  cost: number;
  minRound: number;
  note: string;
}

interface FighterState {
  hp: number;
  ce: number;
}

interface BattleState {
  round: number;
  player: FighterState;
  enemy: FighterState;
  roundsWon: number;
  roundsLost: number;
  over: boolean;
  busy: boolean;
  dealt: { player: number; enemy: number };
}

type Outcome = "victory" | "defeat";

interface FighterView {
  root: HTMLElement;
  hp: HTMLElement;
  hpBar: HTMLElement;
  hpFill: HTMLElement;
  ce: HTMLElement;
  ceBar: HTMLElement;
  ceFill: HTMLElement;
}

interface TechButton {
  el: HTMLButtonElement;
  technique: Technique;
}

const MAX_HP = 100;
const MAX_CE = 100;
const TOTAL_ROUNDS = 3;
const LOCK_MS = 350;
const DODGE_CHANCE = 0.15;
const ENEMY_DAMAGE_MIN = 8;
const ENEMY_DAMAGE_MAX = 22;
const FIST_RESTORE = 8;
const PICK_KEY = "cursed.technique";

/** Веса выбора техники Гэто: красный 30%, синий 30%, фиолетовый 20%, кулак 20%. */
const ENEMY_WEIGHTS: ReadonlyArray<readonly [string, number]> = [
  ["red", 0.3],
  ["blue", 0.3],
  ["purple", 0.2],
  ["fist", 0.2],
];

const SIGILS: Record<string, string> = {
  red: "赤",
  blue: "青",
  purple: "紫",
  fist: "拳",
};

const TECHNIQUES: Technique[] = data.techniques.map((item) => ({
  id: item.id,
  name: item.name,
  damage: [item.damage[0], item.damage[1]],
  cost: item.cost,
  minRound: item.minRound,
  note: item.note,
}));

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function createState(): BattleState {
  return {
    round: 1,
    player: { hp: MAX_HP, ce: MAX_CE },
    enemy: { hp: MAX_HP, ce: MAX_CE },
    roundsWon: 0,
    roundsLost: 0,
    over: false,
    busy: false,
    dealt: { player: 0, enemy: 0 },
  };
}

function fighterView(container: HTMLElement, name: "player" | "enemy"): FighterView | null {
  const root = container.querySelector<HTMLElement>(`[data-fighter="${name}"]`);
  if (!root) return null;

  const hp = root.querySelector<HTMLElement>("[data-hp]");
  const hpBar = root.querySelector<HTMLElement>("[data-hp-bar]");
  const hpFill = root.querySelector<HTMLElement>("[data-hp-fill]");
  const ce = root.querySelector<HTMLElement>("[data-ce]");
  const ceBar = root.querySelector<HTMLElement>("[data-ce-bar]");
  const ceFill = root.querySelector<HTMLElement>("[data-ce-fill]");

  if (!hp || !hpBar || !hpFill || !ce || !ceBar || !ceFill) return null;
  return { root, hp, hpBar, hpFill, ce, ceBar, ceFill };
}

function readPreferred(): string | null {
  try {
    const stored = window.localStorage.getItem(PICK_KEY);
    return stored && TECHNIQUES.some((technique) => technique.id === stored) ? stored : null;
  } catch {
    return null;
  }
}

export function init(): void {
  const section = document.querySelector<HTMLElement>("#battle");
  if (!section) return;

  const techMount = section.querySelector<HTMLElement>("[data-tech-buttons]");
  const logList = section.querySelector<HTMLOListElement>("[data-log]");
  const logCount = section.querySelector<HTMLElement>("[data-log-count]");
  const roundEl = section.querySelector<HTMLElement>("[data-round]");
  const turnEl = section.querySelector<HTMLElement>("[data-turn]");
  const statusEl = section.querySelector<HTMLElement>("[data-battle-status]");
  const roundResultEl = section.querySelector<HTMLElement>("[data-round-result]");
  const resultEl = section.querySelector<HTMLElement>("[data-result]");
  const resultKicker = section.querySelector<HTMLElement>("[data-result-kicker]");
  const resultTitle = section.querySelector<HTMLElement>("[data-result-title]");
  const resultText = section.querySelector<HTMLElement>("[data-result-text]");
  const ratingEl = section.querySelector<HTMLElement>("[data-rating]");
  const retryButton = section.querySelector<HTMLButtonElement>("[data-restart]");

  const playerView = fighterView(section, "player");
  const enemyView = fighterView(section, "enemy");

  if (
    !techMount ||
    !logList ||
    !roundEl ||
    !turnEl ||
    !statusEl ||
    !roundResultEl ||
    !resultEl ||
    !resultKicker ||
    !resultTitle ||
    !resultText ||
    !ratingEl ||
    !playerView ||
    !enemyView
  ) {
    return;
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const buttons: TechButton[] = [];
  let preferred = readPreferred();
  let state = createState();
  let timers: number[] = [];

  const later = (callback: () => void, delay: number): void => {
    timers.push(window.setTimeout(callback, delay));
  };

  const clearTimers = (): void => {
    for (const id of timers) window.clearTimeout(id);
    timers = [];
  };

  const setStatus = (text: string): void => {
    statusEl.textContent = text;
  };

  const setTurn = (text: string): void => {
    turnEl.textContent = text;
  };

  const updateLogCount = (): void => {
    if (logCount) logCount.textContent = String(logList.children.length).padStart(2, "0");
  };

  const addLog = (text: string): void => {
    const item = document.createElement("li");
    item.textContent = text;
    logList.append(item);

    while (logList.children.length > 8) {
      logList.firstElementChild?.remove();
    }

    updateLogCount();
    logList.scrollTop = logList.scrollHeight;
  };

  const renderFighter = (view: FighterView, fighter: FighterState): void => {
    const hp = Math.max(0, Math.round(fighter.hp));
    const ce = Math.max(0, Math.round(fighter.ce));

    view.hp.textContent = String(hp);
    view.ce.textContent = String(ce);
    view.hpBar.setAttribute("aria-valuenow", String(hp));
    view.ceBar.setAttribute("aria-valuenow", String(ce));
    view.hpFill.style.width = `${Math.min(100, hp)}%`;
    view.ceFill.style.width = `${Math.min(100, ce)}%`;
    view.hpBar.classList.toggle("is-low", hp <= 30);
    view.ceBar.classList.toggle("is-low", ce <= 18);
    view.root.classList.toggle("is-critical", hp <= 20);
  };

  const renderButtons = (): void => {
    for (const { el, technique } of buttons) {
      const roundLock = state.round < technique.minRound;
      const ceLock = state.player.ce < technique.cost;
      const blocked = state.busy || state.over;

      el.disabled = blocked || roundLock || ceLock;

      const lock = el.querySelector<HTMLElement>("[data-tech-lock]");
      if (lock) {
        lock.textContent = blocked
          ? ""
          : roundLock
            ? `со ${technique.minRound} раунда`
            : ceLock
              ? `нужно ${technique.cost} CE`
              : "";
      }

      el.classList.toggle("is-preferred", preferred === technique.id);
    }
  };

  const updateUI = (): void => {
    renderFighter(playerView, state.player);
    renderFighter(enemyView, state.enemy);
    roundEl.textContent = String(state.round);
    renderButtons();
  };

  const hit = (who: "player" | "enemy"): void => {
    const view = who === "player" ? playerView : enemyView;
    view.root.classList.remove("is-hit");
    void view.root.offsetWidth;
    view.root.classList.add("is-hit");
    later(() => view.root.classList.remove("is-hit"), 400);
  };

  const buildButtons = (): void => {
    for (const technique of TECHNIQUES) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tech-btn";
      button.dataset.technique = technique.id;

      const top = document.createElement("span");
      top.className = "tech-btn__top";

      const sigil = document.createElement("span");
      sigil.className = "tech-btn__sigil";
      sigil.lang = "ja";
      sigil.setAttribute("aria-hidden", "true");
      sigil.textContent = SIGILS[technique.id] ?? "呪";

      const cost = document.createElement("span");
      cost.className = "tech-btn__cost";
      cost.textContent = technique.cost > 0 ? `${technique.cost} CE` : "0 CE";

      top.append(sigil, cost);

      const name = document.createElement("span");
      name.className = "tech-btn__name";
      name.textContent = technique.name;

      const damage = document.createElement("span");
      damage.className = "tech-btn__damage";
      damage.textContent = `${technique.damage[0]}–${technique.damage[1]}`;

      const lock = document.createElement("span");
      lock.className = "tech-btn__lock";
      lock.dataset.techLock = "";

      button.append(top, name, damage, lock);

      if (technique.minRound > 1) {
        const badge = document.createElement("span");
        badge.className = "tech-btn__badge";
        badge.textContent = `со ${technique.minRound} раунда`;
        button.append(badge);
      }

      button.addEventListener("click", () => playerTurn(technique));
      techMount.append(button);
      buttons.push({ el: button, technique });
    }
  };

  const rollPlayerDamage = (technique: Technique): number => {
    let damage = randomInt(technique.damage[0], technique.damage[1]);
    if (technique.id === "red" && state.round >= 3) {
      damage = Math.round(damage * 1.1);
    }
    return damage;
  };

  const chooseEnemyTechnique = (): Technique => {
    const pool: Array<{ technique: Technique; weight: number }> = [];

    for (const [id, weight] of ENEMY_WEIGHTS) {
      const technique = TECHNIQUES.find((item) => item.id === id);
      if (!technique) continue;
      if (state.round < technique.minRound) continue;
      if (state.enemy.ce < technique.cost) continue;
      pool.push({ technique, weight });
    }

    const fallback = TECHNIQUES.find((technique) => technique.id === "fist");
    if (pool.length === 0) return fallback ?? TECHNIQUES[0];

    const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * total;

    for (const entry of pool) {
      roll -= entry.weight;
      if (roll <= 0) return entry.technique;
    }

    return pool[pool.length - 1].technique;
  };

  const settleRound = (): void => {
    if (state.dealt.player > state.dealt.enemy) state.roundsWon += 1;
    else if (state.dealt.enemy > state.dealt.player) state.roundsLost += 1;

    const hp = Math.max(0, state.player.hp);
    const enemyHp = Math.max(0, state.enemy.hp);

    addLog(`Итог раунда ${state.round}: Годзё ${hp} HP — Гэто ${enemyHp} HP.`);
    roundResultEl.textContent = `Раунд ${state.round}: ${hp} : ${enemyHp}`;
  };

  const judge = (): Outcome => {
    if (state.player.hp > state.enemy.hp) return "victory";
    if (state.player.hp < state.enemy.hp) return "defeat";
    if (state.player.ce > state.enemy.ce) return "victory";
    if (state.player.ce < state.enemy.ce) return "defeat";
    if (state.roundsWon > state.roundsLost) return "victory";
    return "defeat";
  };

  const finish = (outcome: Outcome): void => {
    if (state.over) return;
    state.over = true;
    state.busy = false;

    const victory = outcome === "victory";
    const hp = Math.max(0, state.player.hp);
    const rating = hp + 10 * state.roundsWon;

    resultEl.hidden = false;
    resultEl.dataset.outcome = outcome;
    resultKicker.textContent = victory ? "Победа" : "Поражение";
    resultTitle.textContent = victory ? "Домен устоял." : "Тебя разорвало.";
    resultText.textContent = victory
      ? `Гэто не выдержал пустоты. Осталось ${hp} HP, выиграно раундов: ${state.roundsWon}.`
      : `Гэто дожал. Осталось ${hp} HP, выиграно раундов: ${state.roundsWon}.`;
    ratingEl.textContent = String(rating);

    setTurn(victory ? "Дуэль окончена · победа" : "Дуэль окончена · поражение");
    setStatus(victory ? "Победа. Домен устоял." : "Поражение. Попробуй «Ещё раз».");

    updateUI();
    resultEl.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "nearest" });
    retryButton?.focus({ preventScroll: true });
  };

  const enemyTurn = (): void => {
    if (state.over) return;

    const technique = chooseEnemyTechnique();
    state.enemy.ce = Math.max(0, state.enemy.ce - technique.cost);
    if (technique.id === "fist") {
      state.enemy.ce = Math.min(MAX_CE, state.enemy.ce + FIST_RESTORE);
    }

    const damage = randomInt(ENEMY_DAMAGE_MIN, ENEMY_DAMAGE_MAX);
    const dodged = technique.id !== "blue" && Math.random() < DODGE_CHANCE;

    if (dodged) {
      addLog(`Раунд ${state.round} · ${technique.name}: Годзё читает движение — промах.`);
    } else {
      state.player.hp = Math.max(0, state.player.hp - damage);
      state.dealt.enemy += damage;
      addLog(`Раунд ${state.round} · ${technique.name}: −${damage} HP Годзё.`);
      blip(180, 0.12);
      hit("player");
    }

    settleRound();
    updateUI();

    if (state.player.hp <= 0) {
      later(() => finish("defeat"), LOCK_MS);
      return;
    }

    if (state.round >= TOTAL_ROUNDS) {
      later(() => finish(judge()), LOCK_MS);
      return;
    }

    later(nextRound, LOCK_MS);
  };

  const playerTurn = (technique: Technique): void => {
    if (state.over || state.busy) return;
    if (state.round < technique.minRound || state.player.ce < technique.cost) return;

    state.busy = true;
    blip(280);

    const ceBefore = state.player.ce;
    state.player.ce = Math.max(0, state.player.ce - technique.cost);
    if (technique.id === "fist") {
      state.player.ce = Math.min(MAX_CE, state.player.ce + FIST_RESTORE);
    }
    const restored = state.player.ce - ceBefore;

    const damage = rollPlayerDamage(technique);
    const dodged = technique.id !== "blue" && Math.random() < DODGE_CHANCE;
    const costText =
      technique.cost > 0 ? `−${technique.cost} CE` : restored > 0 ? `+${restored} CE` : "0 CE";

    if (dodged) {
      addLog(`Раунд ${state.round} · ${technique.name}: Гэто уходит — промах. ${costText}.`);
    } else {
      state.enemy.hp = Math.max(0, state.enemy.hp - damage);
      state.dealt.player += damage;
      addLog(`Раунд ${state.round} · ${technique.name}: −${damage} HP Гэто. ${costText}.`);
      hit("enemy");
    }

    updateUI();
    setTurn("Гэто отвечает…");
    setStatus("Ход Гэто.");

    if (state.enemy.hp <= 0) {
      later(() => finish("victory"), LOCK_MS);
      return;
    }

    later(enemyTurn, LOCK_MS);
  };

  const nextRound = (): void => {
    state.round += 1;
    state.dealt.player = 0;
    state.dealt.enemy = 0;
    state.busy = false;

    addLog(`Раунд ${state.round}. Твой ход.`);
    setTurn(`Раунд ${state.round} · твой ход`);
    setStatus("Выбери технику — ход за тобой.");
    updateUI();
  };

  const restart = (): void => {
    clearTimers();
    state = createState();
    resultEl.hidden = true;
    delete resultEl.dataset.outcome;
    roundResultEl.textContent = "";

    playerView.root.classList.remove("is-hit");
    enemyView.root.classList.remove("is-hit");

    logList.replaceChildren();
    addLog("Дуэль началась. Годзё против Гэто.");
    addLog("Раунд 1. Твой ход.");

    setTurn("Раунд 1 · твой ход");
    setStatus("Выбери технику — ход за тобой.");
    updateUI();

    const first = buttons.find((button) => !button.el.disabled);
    first?.el.focus();
  };

  buildButtons();

  if (preferred) {
    const chosen = TECHNIQUES.find((technique) => technique.id === preferred);
    setStatus(
      chosen
        ? `Выбрана техника: ${chosen.name}. Ход за тобой.`
        : "Выбери технику — ход за тобой."
    );
  } else {
    setStatus("Выбери технику — ход за тобой.");
  }

  window.addEventListener("cursed:technique", (event) => {
    if (!(event instanceof CustomEvent)) return;
    const detail: unknown = event.detail;
    if (typeof detail !== "string") return;

    const chosen = TECHNIQUES.find((technique) => technique.id === detail);
    if (!chosen) return;

    preferred = chosen.id;
    renderButtons();
    setStatus(`Выбрана техника: ${chosen.name}. Ход за тобой.`);
  });

  retryButton?.addEventListener("click", restart);

  addLog("Раунд 1. Твой ход.");
  updateUI();
}
