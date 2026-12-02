/**
 * Оболочка страницы: прогресс прокрутки, состояние шапки, переключатель
 * звука. Звук по умолчанию выключен (ТЗ 5.6), синтезируется Web Audio —
 * внешних файлов нет.
 */

const SOUND_KEY = "cursed.sound";

interface SoundState {
  enabled: boolean;
  context: AudioContext | null;
}

const sound: SoundState = { enabled: false, context: null };

function ensureContext(): AudioContext | null {
  if (sound.context) return sound.context;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  sound.context = new Ctor();
  return sound.context;
}

/** Короткий синтезированный «блип»: тип и частота задают характер. */
export function blip(frequency = 320, duration = 0.08, type: OscillatorType = "square"): void {
  if (!sound.enabled) return;
  const context = ensureContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();

  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime;

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.6, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.07, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain).connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function initProgress(): void {
  const bar = document.querySelector<HTMLElement>("[data-progress]");
  if (!bar) return;
  let frame = 0;

  const update = (): void => {
    frame = 0;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0;
    bar.style.transform = `scaleX(${ratio})`;
  };

  const onScroll = (): void => {
    if (frame) return;
    frame = window.requestAnimationFrame(update);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
}

function initHeader(): void {
  const header = document.querySelector<HTMLElement>("[data-header]");
  if (!header) return;
  let lastY = window.scrollY;

  const update = (): void => {
    const y = window.scrollY;
    header.classList.toggle("is-solid", y > window.innerHeight * 0.6);
    header.classList.toggle("is-hidden", y > lastY && y > window.innerHeight);
    lastY = y;
  };

  window.addEventListener(
    "scroll",
    () => {
      window.requestAnimationFrame(update);
    },
    { passive: true }
  );
  update();
}

function initSoundToggle(): void {
  const button = document.querySelector<HTMLButtonElement>("[data-sound-toggle]");
  if (!button) return;

  const stored = window.localStorage.getItem(SOUND_KEY);
  sound.enabled = stored === "on";
  button.setAttribute("aria-pressed", String(sound.enabled));

  button.addEventListener("click", () => {
    sound.enabled = !sound.enabled;
    button.setAttribute("aria-pressed", String(sound.enabled));
    window.localStorage.setItem(SOUND_KEY, sound.enabled ? "on" : "off");
    if (sound.enabled) blip(440, 0.09, "triangle");
  });

  // клики по кнопкам страницы дают тихий отклик, если звук включён
  document.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    if (target?.closest(".btn")) blip(260, 0.06);
  });
}

export function initShell(): void {
  initProgress();
  initHeader();
  initSoundToggle();
}
