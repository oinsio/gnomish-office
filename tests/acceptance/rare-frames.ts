import type { BrowserContext } from "@playwright/test";

/** Чаще кадры не нужны, потому что сценарии читают страницу, а не смотрят на движение. */
const pauseMs = 2000;

/**
 * Просит браузер рисовать реже. Видеокарты у него в проверках нет, поэтому цех с гномами рисует
 * процессор. Одно окно без такого предела занимает больше семи ядер, и соседние сценарии не
 * успевают дождаться страницы.
 */
export const drawRarely = (context: BrowserContext) =>
  context.addInitScript((pause) => {
    let nextAt = 0;
    window.requestAnimationFrame = (draw) => {
      const wait = Math.max(nextAt - performance.now(), 0);
      return window.setTimeout(() => {
        nextAt = performance.now() + pause;
        draw(performance.now());
      }, wait);
    };
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  }, pauseMs);
