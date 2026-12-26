import { useEffect } from "react";

/** Как браузер называет клавиши в `event.key`. */
export const Key = {
  arrowDown: "ArrowDown",
  arrowUp: "ArrowUp",
  enter: "Enter",
  escape: "Escape",
} as const;

const keyPress = "keydown" satisfies keyof WindowEventMap;

/** Делает `act`, когда человек нажал Esc. Если Esc уже закрыл открытый список, ничего не делает. */
export function useEscape(act: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === Key.escape && !event.defaultPrevented) act();
    };
    addEventListener(keyPress, onKeyDown);
    return () => removeEventListener(keyPress, onKeyDown);
  }, [act]);
}
