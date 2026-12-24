import type { FactoryOverviewModel } from "./factory-overview-view-model.ts";
import "./factory-overview-view.css";

function TroubleView({
  trouble,
}: {
  trouble: NonNullable<FactoryOverviewModel["awaiting"]["trouble"]>;
}) {
  const { text, message, advice, settings } = trouble;
  return (
    <div className="awaiting-trouble">
      <p className="trouble">{text}</p>
      {message && <p className="executable-message">{message}</p>}
      {advice && (
        <p>
          {advice.text} <code>{advice.command}</code>
        </p>
      )}
      {settings && (
        <button type="button" onClick={settings.open}>
          {settings.text}
        </button>
      )}
    </div>
  );
}

function AwaitingTasksView({ awaiting }: { awaiting: FactoryOverviewModel["awaiting"] }) {
  const { countText, tasks, projectText, incompleteText, receiptText, trouble } = awaiting;
  return (
    <>
      <h2>{countText}</h2>
      {trouble && <TroubleView trouble={trouble} />}
      {projectText && <p className="quiet">{projectText}</p>}
      {tasks.length > 0 && (
        <ul className="awaiting-tasks">
          {tasks.map(({ id, taskNumber, title, reasonText }) => (
            <li key={id}>
              <span className="task-number">{taskNumber}</span>
              <span className="task-title">{title}</span>
              <span className="stop-reason">{reasonText}</span>
            </li>
          ))}
        </ul>
      )}
      {incompleteText && <p>{incompleteText}</p>}
      {receiptText && <p className="quiet">{receiptText}</p>}
    </>
  );
}

export function FactoryOverviewView({ overview }: { overview: FactoryOverviewModel }) {
  const { status, awaiting, refresh } = overview;
  return (
    <section className="factory-overview">
      {status && (
        <div className="factory-status">
          <p className="status-name">{status.text}</p>
          {status.lastSnapshotText && <p className="quiet">{status.lastSnapshotText}</p>}
          {status.troubleText && <p className="trouble">{status.troubleText}</p>}
        </div>
      )}
      <AwaitingTasksView awaiting={awaiting} />
      <button type="button" disabled={!refresh.act} onClick={refresh.act}>
        {refresh.text}
      </button>
      {refresh.hintText && <p className="quiet">{refresh.hintText}</p>}
      {refresh.troubleText && (
        <p role="alert" className="trouble">
          {refresh.troubleText}
        </p>
      )}
    </section>
  );
}
