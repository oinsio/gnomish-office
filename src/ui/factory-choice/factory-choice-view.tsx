import { ChoiceListView } from "../choice-list/choice-list-view.tsx";
import type { FactoryChoiceModel } from "./factory-choice-view-model.ts";
import "./factory-choice-view.css";

export function FactoryChoiceView({ choice }: { choice: FactoryChoiceModel }) {
  const { factories, headline, missingText, neverStarted } = choice;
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
      {neverStarted.map(({ id, text }) => (
        <p key={id} className="quiet">
          {text}
        </p>
      ))}
    </section>
  );
}
