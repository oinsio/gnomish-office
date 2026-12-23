import type { ConnectionStatusModel } from "./connection-status-view-model.ts";
import "./connection-status-view.css";

export function ConnectionStatusView({ connection }: { connection: ConnectionStatusModel }) {
  const { status, text, advice } = connection;
  return (
    <div role="status" className="connection-status" data-status={status}>
      <span>{text}</span>
      {advice && (
        <p>
          {advice.text} <code>{advice.command}</code>
        </p>
      )}
    </div>
  );
}
