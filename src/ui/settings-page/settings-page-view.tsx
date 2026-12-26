import type { ReactNode } from "react";
import { ChoiceListView } from "../choice-list/choice-list-view.tsx";
import { useEscape } from "../keyboard.ts";
import type { SettingsPageModel } from "./settings-page-view-model.ts";
import "./settings-page-view.css";

// Requirement: ui/settings-page / Возврат из настроек
type SettingsPageViewProps = {
  page: SettingsPageModel;
  /** Остальные разделы настроек. */
  children: ReactNode;
};

export function SettingsPageView({ page, children }: SettingsPageViewProps) {
  const { title, languages, back } = page;

  useEscape(back.act);

  return (
    <>
      <section className="settings-page">
        <button type="button" className="main" onClick={back.act}>
          {back.text}
        </button>
        <h1>{title}</h1>
        <ChoiceListView list={languages} />
      </section>
      {children}
    </>
  );
}
