import { ChoiceListView } from "../choice-list/choice-list-view.tsx";
import { CoatOrderView } from "./coat-order-view.tsx";
import type { LookSettingsModel } from "./look-settings-view-model.ts";
import "./look-settings-view.css";

export function LookSettingsView({ settings }: { settings: LookSettingsModel }) {
  const { title, modelSet, coatOrder, lists, location } = settings;
  return (
    <section className="look-settings">
      <h2>{title}</h2>
      <ChoiceListView list={modelSet} />
      {coatOrder && <CoatOrderView order={coatOrder} />}
      {lists.map((list) => (
        <ChoiceListView key={list.caption} list={list} />
      ))}
      <label className="location-switch">
        <input
          type="checkbox"
          role="switch"
          checked={location.isUsed}
          aria-checked={location.isUsed}
          onChange={location.toggle}
        />
        {location.caption}
      </label>
      <p aria-live="polite" className="quiet">
        {location.outcomeText}
      </p>
    </section>
  );
}
