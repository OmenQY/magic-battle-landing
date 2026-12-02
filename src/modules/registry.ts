/**
 * Реестр модулей секций. Каждый модуль экспортирует init(), которая
 * вызывается один раз при загрузке. Падение одного модуля не должно
 * ломать остальные — поэтому try/catch на каждом.
 */
import * as hero from "./hero";
import * as ticker from "./ticker";
import * as roster from "./roster";
import * as cursor from "./cursor";
import * as parallax from "./parallax";
import * as tilt from "./tilt";
import * as domain from "./domain";
import * as techniques from "./techniques";
import * as battle from "./battle";
import * as story from "./story";
import * as gallery from "./gallery";
import * as cta from "./cta";

interface SectionModule {
  init: () => void;
}

const modules: Array<[string, SectionModule]> = [
  ["hero", hero],
  ["ticker", ticker],
  ["roster", roster],
  ["cursor", cursor],
  ["parallax", parallax],
  ["tilt", tilt],
  ["domain", domain],
  ["techniques", techniques],
  ["battle", battle],
  ["story", story],
  ["gallery", gallery],
  ["cta", cta],
];

export function initAll(): void {
  for (const [name, mod] of modules) {
    try {
      mod.init();
    } catch (error) {
      console.error(`[section:${name}] init failed`, error);
    }
  }
}
