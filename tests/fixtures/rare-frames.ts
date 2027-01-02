import type { BrowserContext } from "@playwright/test";

/** Чаще кадры не нужны, потому что тесты читают страницу, а не смотрят на движение. */
const pauseMs = 2000;

/**
 * Просит браузер рисовать реже. На серверах GitHub видеокарты нет, поэтому цех с гномами рисует
 * процессор. Одно окно без такого предела занимает больше семи ядер, и соседние тесты не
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

/**
 * Просит браузер не закрашивать сцену и не готовить для неё картинки. Код цеха выполняется целиком,
 * а холст остаётся пустым, потому что картинку тесты не проверяют (решение 0013). Без видеокарты
 * первый кадр цеха с гномами занимал процессор дольше, чем тест ждёт страницу.
 */
export const leaveCanvasEmpty = (context: BrowserContext) =>
  context.addInitScript(() => {
    const drawNothing = () => undefined;
    Object.assign(WebGL2RenderingContext.prototype, {
      drawArrays: drawNothing,
      drawElements: drawNothing,
      drawArraysInstanced: drawNothing,
      drawElementsInstanced: drawNothing,
      texSubImage2D: drawNothing,
      generateMipmap: drawNothing,
    });
  });
