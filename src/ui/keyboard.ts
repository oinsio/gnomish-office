import { useEffect, useEffectEvent } from "react";

/** Как браузер называет клавиши в `event.key`. */
export const Key = {
  arrowDown: "ArrowDown",
  arrowLeft: "ArrowLeft",
  arrowRight: "ArrowRight",
  arrowUp: "ArrowUp",
  enter: "Enter",
  escape: "Escape",
  tab: "Tab",
} as const;

const keyPress = "keydown" satisfies keyof WindowEventMap;

/** Второе нажатие раньше этого срока считается продолжением первого. */
const doublePressMs = 500;
/** Когда клавиша Esc закрыла окно в последний раз. */
let closedByEscapeAtMs = Number.NEGATIVE_INFINITY;

/**
 * Закрывает окно по Esc, где бы ни стоял выбор с клавиатуры. Страница под окном получает нажатие
 * позже окна и ничего с ним не делает.
 */
export function useEscapeToClose(close: () => void) {
  const closeLatest = useEffectEvent(close);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== Key.escape) return;
      closedByEscapeAtMs = event.timeStamp;
      // Иначе браузер тем же нажатием закроет окно, которое открылось вместо закрытого.
      event.preventDefault();
      closeLatest();
    };
    addEventListener(keyPress, onKeyDown, { capture: true });
    return () => removeEventListener(keyPress, onKeyDown, { capture: true });
  }, []);
}

/** Человек нажал Esc дважды подряд или держит её, хотя окно закрылось уже от первого нажатия. */
const repeatsClosing = ({ repeat, timeStamp }: KeyboardEvent) =>
  repeat || timeStamp - closedByEscapeAtMs < doublePressMs;

/** Делает `act`, когда человек нажал Esc. Если Esc уже закрыл открытый список или окно, ничего не делает. */
export function useEscape(act: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== Key.escape || event.defaultPrevented || repeatsClosing(event)) return;
      act();
    };
    addEventListener(keyPress, onKeyDown);
    return () => removeEventListener(keyPress, onKeyDown);
  }, [act]);
}

/** То, на чём в окне останавливается клавиша Tab. */
const tabStops = 'button, a[href], [tabindex="0"]';

type TabPress = Pick<KeyboardEvent, "key" | "shiftKey" | "preventDefault">;

/**
 * Не выпускает выбор из открытого окна. Браузер прячет от клавиши Tab страницу под окном, но после
 * последнего элемента уводит выбор на свои кнопки.
 */
export function keepTabInside(event: TabPress, window: HTMLElement) {
  if (event.key !== Key.tab) return;
  const stops = [...window.querySelectorAll<HTMLElement>(tabStops)];
  const place = stops.indexOf(document.activeElement as HTMLElement);
  const edge = event.shiftKey ? 0 : stops.length - 1;
  if (place !== -1 && place !== edge) return;
  event.preventDefault();
  stops.at(event.shiftKey ? -1 : 0)?.focus();
}
