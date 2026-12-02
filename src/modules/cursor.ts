/**
 * Курсор-«проклятая энергия»: точка 6px + шлейф из восьми угловатых
 * «осколков», догоняющих точку с задержкой (ТЗ 5.1).
 *
 * Не рисуется на тач-устройствах и при prefers-reduced-motion; прячется
 * над полями ввода и в открытом лайтбоксе; не перехватывает клики.
 */

const SHARDS = 8;
const DOT_EASE = 0.35;

interface Point {
  x: number;
  y: number;
}

export function init(): void {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const root = document.createElement("div");
  root.className = "cursed-cursor";
  root.setAttribute("aria-hidden", "true");

  const dot = document.createElement("span");
  dot.className = "cursed-cursor__dot";
  root.append(dot);

  const shards: HTMLSpanElement[] = [];
  for (let index = 0; index < SHARDS; index += 1) {
    const shard = document.createElement("span");
    shard.className = "cursed-cursor__shard";
    shard.style.setProperty("--shard-index", String(index));
    root.append(shard);
    shards.push(shard);
  }

  document.body.append(root);

  const points: Point[] = Array.from({ length: SHARDS + 1 }, () => ({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  }));
  let target: Point = { ...points[0] };
  let frame = 0;
  let visible = false;

  const paint = (): void => {
    frame = 0;

    const head = points[0];
    head.x += (target.x - head.x) * DOT_EASE;
    head.y += (target.y - head.y) * DOT_EASE;
    dot.style.transform = `translate3d(${head.x}px, ${head.y}px, 0)`;

    for (let index = 0; index < shards.length; index += 1) {
      const previous = points[index];
      const current = points[index + 1];
      current.x += (previous.x - current.x) * 0.28;
      current.y += (previous.y - current.y) * 0.28;
      shards[index].style.transform = `translate3d(${current.x.toFixed(1)}px, ${current.y.toFixed(1)}px, 0)`;
    }

    const busy =
      Math.abs(target.x - head.x) > 0.2 || Math.abs(target.y - head.y) > 0.2;
    if (busy || visible) frame = window.requestAnimationFrame(paint);
  };

  const schedule = (): void => {
    if (frame) return;
    frame = window.requestAnimationFrame(paint);
  };

  const setVisible = (value: boolean): void => {
    if (value === visible) return;
    visible = value;
    root.classList.toggle("is-visible", value);
    if (value) schedule();
  };

  const isOpaque = (node: EventTarget | null): boolean => {
    if (!(node instanceof Element)) return false;
    if (node.closest("input, textarea, select, [contenteditable='true']")) return true;
    if (node.closest("dialog[open]")) return true;
    const hidden = node.closest("[data-cursor-hidden]");
    return hidden !== null;
  };

  document.addEventListener(
    "pointermove",
    (event: PointerEvent) => {
      target = { x: event.clientX, y: event.clientY };
      setVisible(!isOpaque(event.target));
      schedule();
    },
    { passive: true },
  );

  document.addEventListener("pointerdown", (event: PointerEvent) => {
    if (isOpaque(event.target)) return;
    root.classList.add("is-pressed");
  });

  document.addEventListener("pointerup", () => root.classList.remove("is-pressed"));

  const leave = (): void => setVisible(false);
  document.documentElement.addEventListener("mouseleave", leave);
  window.addEventListener("blur", leave);

  // лайтбокс и мобильное меню открываются кликом — перепроверяем видимость
  const observer = new MutationObserver(() => {
    if (document.querySelector("dialog[open]")) setVisible(false);
  });
  observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
}
