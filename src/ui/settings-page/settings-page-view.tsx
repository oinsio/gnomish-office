import { useEffect } from "react";
import { ChoiceListView } from "../choice-list/choice-list-view.tsx";
import { Key } from "../keyboard.ts";
import type { SettingsPageModel } from "./settings-page-view-model.ts";
import "./settings-page-view.css";

// Requirement: ui/settings-page / Возврат из настроек
export function SettingsPageView({ page }: { page: SettingsPageModel }) {
  const { title, languages, back } = page;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Если Esc закрыл открытый список, страница остаётся.
      if (event.key === Key.escape && !event.defaultPrevented) back.act();
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [back]);

  return (
    <section className="settings-page">
      <button type="button" onClick={back.act}>
        {back.text}
      </button>
      <h1>{title}</h1>
      <ChoiceListView list={languages} />
    </section>
  );
}
