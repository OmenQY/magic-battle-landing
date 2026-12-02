/**
 * 08-gallery — лайтбокс на нативном <dialog>.
 *
 * showModal() даёт top-layer и инертный фон; сверху — ручной focus-trap
 * (Tab/Shift+Tab), стрелки/Home/End, Esc (нативный cancel), клик по фону
 * и свайп. Фокус возвращается на карточку, с которой открыли.
 */

function readDimension(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function init(): void {
  const dialog = document.querySelector<HTMLDialogElement>("[data-gallery-dialog]");
  const cards = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-gallery-open]"));
  if (!dialog || cards.length === 0) return;

  const image = dialog.querySelector<HTMLImageElement>("[data-gallery-image]");
  const source = dialog.querySelector<HTMLSourceElement>("[data-gallery-source]");
  const titleNode = dialog.querySelector<HTMLElement>("[data-gallery-title]");
  const authorNode = dialog.querySelector<HTMLElement>("[data-gallery-author]");
  const indexNode = dialog.querySelector<HTMLElement>("[data-gallery-index]");
  const totalNode = dialog.querySelector<HTMLElement>("[data-gallery-total]");
  const closeButton = dialog.querySelector<HTMLButtonElement>("[data-gallery-close]");
  const prevButton = dialog.querySelector<HTMLButtonElement>("[data-gallery-prev]");
  const nextButton = dialog.querySelector<HTMLButtonElement>("[data-gallery-next]");

  if (
    !image ||
    !source ||
    !titleNode ||
    !authorNode ||
    !indexNode ||
    !totalNode ||
    !closeButton ||
    !prevButton ||
    !nextButton
  ) {
    return;
  }

  const total = cards.length;
  const controls = [closeButton, prevButton, nextButton];
  let current = 0;
  let lastTrigger: HTMLElement | null = null;

  totalNode.textContent = String(total).padStart(2, "0");

  const render = (index: number): void => {
    current = (index + total) % total;
    const card = cards[current];
    const slug = card.dataset.slug ?? "";
    const title = card.dataset.title ?? "";
    const author = card.dataset.author ?? "";
    if (!slug) return;

    // Источник avif берём из карточки: у постеров с битым avif его нет,
    // и тогда picture автоматически отдаёт jpg.
    const cardSource = card.querySelector<HTMLSourceElement>("source[srcset]");
    const avif = cardSource?.getAttribute("srcset") ?? "";
    if (avif) {
      source.srcset = avif;
    } else {
      source.removeAttribute("srcset");
    }

    image.src = `/img/${slug}.jpg`;
    image.alt =
      author === "автор неизвестен"
        ? `Постер «${title}», автор неизвестен`
        : `Постер «${title}», автор: ${author}`;

    const width = readDimension(card.dataset.w);
    const height = readDimension(card.dataset.h);
    if (width !== null && height !== null) {
      image.width = width;
      image.height = height;
    }

    titleNode.textContent = title;
    authorNode.textContent = author;
    indexNode.textContent = String(current + 1).padStart(2, "0");
  };

  const openAt = (index: number, trigger: HTMLButtonElement): void => {
    lastTrigger = trigger;
    render(index);

    if (!dialog.open) {
      dialog.showModal();
    }
    document.documentElement.classList.add("is-lightbox-open");
    closeButton.focus();
  };

  const close = (): void => {
    if (dialog.open) dialog.close();
  };

  cards.forEach((card, index) => {
    card.addEventListener("click", () => openAt(index, card));
  });

  closeButton.addEventListener("click", close);
  prevButton.addEventListener("click", () => render(current - 1));
  nextButton.addEventListener("click", () => render(current + 1));

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });

  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("is-lightbox-open");
    const trigger = lastTrigger;
    lastTrigger = null;
    if (trigger && trigger.isConnected) trigger.focus();
  });

  dialog.addEventListener("keydown", (event) => {
    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault();
        render(current - 1);
        break;
      case "ArrowRight":
        event.preventDefault();
        render(current + 1);
        break;
      case "Home":
        event.preventDefault();
        render(0);
        break;
      case "End":
        event.preventDefault();
        render(total - 1);
        break;
      case "Tab": {
        const first = controls[0];
        const last = controls[controls.length - 1];
        const active = document.activeElement;
        const inside = controls.some((control) => control === active);

        if (!inside) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
        break;
      }
      default:
        break;
    }
  });

  // свайп на мобиле: горизонтальный жест листает постеры
  let touchStartX = 0;
  let touchStartY = 0;

  dialog.addEventListener(
    "touchstart",
    (event) => {
      const touch = event.changedTouches[0];
      if (!touch) return;
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
    },
    { passive: true }
  );

  dialog.addEventListener(
    "touchend",
    (event) => {
      const touch = event.changedTouches[0];
      if (!touch) return;
      const deltaX = touch.clientX - touchStartX;
      const deltaY = touch.clientY - touchStartY;
      if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        render(current + (deltaX < 0 ? 1 : -1));
      }
    },
    { passive: true }
  );
}
