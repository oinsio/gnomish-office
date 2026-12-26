import { useLayoutEffect, useSyncExternalStore } from "react";
import { accentColors } from "../../scene/look.ts";
import { SceneTheme } from "../../scene/scene-order.ts";
import { ThemeChoice } from "../preferences/preferences.ts";
import type { Look } from "./look-choice.ts";

const deviceIsDark = "(prefers-color-scheme: dark)";
const changed = "change" satisfies keyof MediaQueryListEventMap;

function watchDevice(onChange: () => void) {
  const query = matchMedia(deviceIsDark);
  query.addEventListener(changed, onChange);
  return () => query.removeEventListener(changed, onChange);
}

const readDevice = () => matchMedia(deviceIsDark).matches;

// Requirement: ui/look-settings / Тема всего приложения
/** Какой вид сейчас у приложения. Тема «как на устройстве» следит за режимом устройства. */
export function useShownTheme(choice: ThemeChoice): SceneTheme {
  const isDeviceDark = useSyncExternalStore(watchDevice, readDevice);
  switch (choice) {
    case ThemeChoice.light:
      return SceneTheme.light;
    case ThemeChoice.dark:
      return SceneTheme.dark;
    case ThemeChoice.device:
      return isDeviceDark ? SceneTheme.dark : SceneTheme.light;
  }
}

const accentVariable = "--accent";

// Requirement: ui/look-settings / Цвет акцента всего приложения
/** Передаёт стилям всех страниц тему и цвет акцента. */
export function useDocumentLook(theme: SceneTheme, accent: Look["accent-color"]) {
  useLayoutEffect(() => {
    const { documentElement } = document;
    documentElement.dataset.theme = theme;
    documentElement.style.setProperty(accentVariable, accentColors[accent]);
  }, [theme, accent]);
}
