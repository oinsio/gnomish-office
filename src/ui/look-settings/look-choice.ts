import { useState } from "react";
import { usualSetCode } from "../../scene/model-sets.ts";
import {
  DaytimeChoice,
  type Preferences,
  readPreference,
  savePreference,
  ThemeChoice,
} from "../preferences/preferences.ts";

type LookPart = "model-set" | "theme" | "accent-color" | "daytime" | "use-location" | "coat-orders";

/** Что человек выбрал в разделе «Оформление». */
export type Look = Pick<Preferences, LookPart>;

/** Оформление, пока человек ничего не выбирал. */
const usualLook: Look = {
  "model-set": usualSetCode,
  theme: ThemeChoice.device,
  "accent-color": "orange",
  daytime: DaytimeChoice.clock,
  "use-location": false,
  "coat-orders": {},
};

const readLook = (): Look => ({
  "model-set": readPreference("model-set") ?? usualLook["model-set"],
  theme: readPreference("theme") ?? usualLook.theme,
  "accent-color": readPreference("accent-color") ?? usualLook["accent-color"],
  daytime: readPreference("daytime") ?? usualLook.daytime,
  "use-location": readPreference("use-location") ?? usualLook["use-location"],
  "coat-orders": readPreference("coat-orders") ?? usualLook["coat-orders"],
});

export type LookChoice = {
  look: Look;
  choose: <Name extends LookPart>(name: Name, value: Preferences[Name]) => void;
};

// Requirement: ui/look-settings / Оформление сохраняется
/** Выбранное оформление. Браузер помнит каждый выбор под своим именем. */
export function useLookChoice(): LookChoice {
  const [look, setLook] = useState(readLook);

  function choose<Name extends LookPart>(name: Name, value: Preferences[Name]) {
    savePreference(name, value);
    setLook((previous) => ({ ...previous, [name]: value }));
  }
  return { look, choose };
}
