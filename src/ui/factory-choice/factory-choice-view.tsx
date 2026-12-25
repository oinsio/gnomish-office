import { ChoiceListView } from "../choice-list/choice-list-view.tsx";
import type { FactoryChoiceModel } from "./factory-choice-view-model.ts";
import "./factory-choice-view.css";

export function FactoryChoiceView({ choice }: { choice: FactoryChoiceModel }) {
  const { factories, headline, missingText, hiddenHint, neverStarted } = choice;
  return (
    <section className="factory-choice">
      {factories && <ChoiceListView list={factories} />}
      {headline && (
        <>
          <h1>{headline.title}</h1>
          {headline.text && <p>{headline.text}</p>}
        </>
      )}
      {missingText && <p role="status">{missingText}</p>}
      {hiddenHint && (
        <div className="hidden-hint">
          <p>{hiddenHint.text}</p>
          <button type="button" onClick={hiddenHint.openSettings}>
            {hiddenHint.settingsText}
          </button>
        </div>
      )}
      {neverStarted.map(({ id, text }) => (
        <p key={id} className="quiet">
          {text}
        </p>
      ))}
    </section>
  );
}
