import { type ReactNode, useState } from "react";
import type { TaskDocumentsModel } from "./task-documents-view-model.ts";
import "./task-documents-view.css";

type Stop = NonNullable<TaskDocumentsModel["stop"]>;
type Visit = NonNullable<TaskDocumentsModel["journey"]>["visits"][number];
type Attempt = Visit["attempts"][number];

function Lines({ lines }: { lines: TaskDocumentsModel["notes"] }) {
  return lines.map(({ id, text }) => <p key={id}>{text}</p>);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="task-documents-section" aria-label={title}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function ErrorText({ error }: { error: NonNullable<Stop["error"]> }) {
  const [isWhole, setIsWhole] = useState(false);
  const { firstLine, whole, button } = error;
  if (!button) return <p>{whole}</p>;
  return (
    <>
      <p>{isWhole ? whole : firstLine}</p>
      <button type="button" aria-expanded={isWhole} onClick={() => setIsWhole(!isWhole)}>
        {button}
      </button>
    </>
  );
}

function StopSection({ stop: { title, lines, error } }: { stop: Stop }) {
  return (
    <Section title={title}>
      <Lines lines={lines} />
      {error && <ErrorText error={error} />}
    </Section>
  );
}

function AttemptView({ attempt: { law, text, checks } }: { attempt: Attempt }) {
  return (
    <div className="task-documents-attempt">
      {law && (
        <p className="task-documents-law">
          <span>{law.text}</span>
          {law.commit && (
            <>
              {" "}
              <span>{law.commit}</span>
            </>
          )}
        </p>
      )}
      <h5>{text}</h5>
      {checks.map((check) => (
        <div key={check.id} className="task-documents-check">
          <p>{check.text}</p>
          <div className="task-documents-notes">
            <Lines lines={check.notes} />
          </div>
        </div>
      ))}
    </div>
  );
}

function JourneyVisit({ visit: { stage, attempts } }: { visit: Visit }) {
  return (
    <>
      <h4>{stage}</h4>
      {attempts.map((attempt) => (
        <AttemptView key={attempt.id} attempt={attempt} />
      ))}
    </>
  );
}

/** Разделы карточки. Тексты задачи стоят в них обычным текстом, и разметка не действует. */
export function TaskDocumentsView({ documents }: { documents: TaskDocumentsModel }) {
  const { notes, stop, description, decisions, journey } = documents;
  return (
    <div className="task-documents">
      {notes.map(({ id, text }) => (
        <p key={id} role="status">
          {text}
        </p>
      ))}
      {stop && <StopSection stop={stop} />}
      {description && (
        <Section title={description.title}>
          <p>{description.text}</p>
        </Section>
      )}
      {decisions && (
        <Section title={decisions.title}>
          {decisions.list.map(({ id, text, origin }) => (
            <div key={id} className="task-documents-decision">
              <p>{text}</p>
              {origin && <p>{origin}</p>}
            </div>
          ))}
        </Section>
      )}
      {journey && (
        <Section title={journey.title}>
          <Lines lines={journey.notes} />
          {journey.visits.map((visit) => (
            <JourneyVisit key={visit.id} visit={visit} />
          ))}
        </Section>
      )}
    </div>
  );
}
