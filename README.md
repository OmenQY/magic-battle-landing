# Магическая битва — интерактивный лендинг

Fan-made одностраничник по мотивам Jujutsu Kaisen: проклятая энергия, ростер,
расширение территории и дуэль на три раунда. Vanilla TypeScript + Vite, без
runtime-зависимостей, с ассетами в AVIF.

> Fan-made project. Jujutsu Kaisen © Gege Akutami / Shueisha / MAPPA.
> Не аффилирован с правообладателями. Все изображения принадлежат авторам,
> указанным в галерее.

## Живая версия

**https://omenqy.github.io/magic-battle-landing/** — сборка на GitHub Pages
(ветка `gh-pages`). Деплой: `npm run pages` → ветка `gh-pages` → Pages.

## Быстрый старт

```bash
npm install          # один раз
npm run dev          # http://localhost:5173
npm run build        # сборка в dist/
npm run preview      # локальный просмотр dist/
```

## Проверки

```bash
npm run build          # assemble + tsc --noEmit + vite build
node scripts/check.mjs # статический аудит разметки и ассетов
npm run e2e            # интерактивный прогон в headless Edge (macOS)
node scripts/shoot.mjs http://localhost:4310   # скриншоты всех секций
```

`scripts/e2e.mjs` поднимает Edge с CDP и проверяет то, что не видно в статике:
звук и `localStorage`, активную строку скроллителлинга, четыре техники и
изменение HP в бою, открытие лайтбокса, листание стрелками и закрытие по
`Escape`, отсутствие горизонтального скролла на 390 px и чистой консоли.
Скриншоты прогона падают в `.preview/e2e/`.

## Как устроен проект

```
images/                  исходники постеров (JPEG, водяные знаки сохранены)
public/img/              оптимизированные копии: <slug>.avif + <slug>.jpg
src/shell.html           каркас документа: <head>, шапка, прогресс, звук
src/sections.json        порядок и темы секций
src/sections/NN-*.html   партиалы секций (фрагменты HTML)
src/styles/tokens.css    дизайн-токены (цвета, шрифты, размеры)
src/styles/base.css      reset, типографика, утилиты
src/styles/components.css кнопки, бейджи, паспарту, сетка
src/styles/sections/     стили каждой секции
src/modules/*.ts         поведение: по одному модулю на секцию + cursor/parallax/tilt
src/data/characters.json персонажи и техники
src/data/art.json        подписи постеров и авторы
src/data/img.json        реальные размеры картинок (генерируется)
scripts/assemble.mjs     склейка shell + партиалов в index.html
scripts/images.mjs       JPEG → AVIF/JPEG + img.json
scripts/check.mjs        статический аудит разметки и ассетов
scripts/shoot.mjs        скриншоты секций в двух ширинах (headless Edge)
scripts/e2e.mjs          интерактивный прогон через CDP (Edge/Chrome)
```

`index.html` в корне генерируется и не редактируется руками. Правки — в
партиалах, затем `npm run assemble`.

## Скрипты

| Скрипт | Что делает |
| --- | --- |
| `npm run dev` | Vite dev-сервер с HMR |
| `npm run build` | склейка секций + `tsc --noEmit` + production-сборка |
| `npm run preview` | просмотр готовой сборки |
| `npm run assemble` | только склейка `index.html` |
| `npm run images` | пересборка картинок и `src/data/img.json` |
| `npm run check` | статические проверки разметки (9 секций, alt, размеры, ассеты) |
| `npm run e2e` | интерактивный прогон: звук, бой, лайтбокс, клавиатура, 390 px |
| `npm run shots` | скриншоты всех секций в 1440 и 390 |

`node scripts/assemble.mjs --out path/` пишет результат в указанную папку —
удобно, когда партиалы собирают несколько человек параллельно.

## Новая секция

1. Добавь запись в `src/sections.json` (`id`, `file`, `theme`, `label`).
2. Создай `src/sections/NN-id.html` (фрагмент, без `<html>`/`<head>`).
3. Создай `src/styles/sections/NN-id.css` и добавь `@import` в `src/styles/main.css`.
4. Создай `src/modules/id.ts` с `export function init(): void` и подключи в
   `src/modules/registry.ts`.
5. `npm run assemble && npm run build`.

## Доступность и производительность

- Семантические `section`/`nav`/`footer`, один `h1`, `aria-labelledby` у секций.
- Видимый `:focus-visible`, skip-link, `prefers-reduced-motion` отключает
  параллакс, курсор, tilt и лайтбокс-анимации.
- Изображения: `<picture>` AVIF + JPEG, `width`/`height` из `img.json`,
  `loading="lazy"` везде, кроме первого экрана.
- Анимируются только `transform`/`opacity`/`filter`; бесконечная лента
  останавливается при `hover`.

## Деплой

`npm run build` → содержимое `dist/` — это статика. Подходит любой хостинг
(Netlify, Vercel, GitHub Pages, S3). Домен в `<meta property="og:url">` и
`<link rel="canonical">` нужно подставить после выбора хостинга.
