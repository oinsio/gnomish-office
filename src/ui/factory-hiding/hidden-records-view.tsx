import type { FactoryHidingModel } from "./factory-hiding-view-model.ts";
import { HidingButtonView } from "./hiding-button-view.tsx";
import "./hidden-records-view.css";

/** Незапускавшиеся проекты, которые можно скрыть, и всё, что уже скрыто. */
export function HiddenRecordsView({ hiding }: { hiding: FactoryHidingModel }) {
  const { hintText, brokenFileText, neverStarted, hidden } = hiding;
  return (
    <>
      {brokenFileText && <p className="trouble">{brokenFileText}</p>}
      {hintText && <p className="quiet">{hintText}</p>}
      {neverStarted && (
        <div>
          <h3>{neverStarted.title}</h3>
          <ul className="factory-records never-started">
            {neverStarted.records.map(({ id, name, button }) => (
              <li key={id}>
                <span className="record-name">{name}</span>
                <HidingButtonView button={button} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {hidden && (
        <div>
          <h3>{hidden.title}</h3>
          <ul className="factory-records hidden-records">
            {hidden.records.map(({ id, name, kindText, button }) => (
              <li key={id}>
                <span className="record-name">{name}</span>
                <span className="record-kind quiet">{kindText}</span>
                <HidingButtonView button={button} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
