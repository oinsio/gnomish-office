import { useTranslation } from "react-i18next";
import type { ConnectionStatus as Status } from "./server-link.ts";
import "./connection-status.css";

const launchCommand = "npx github:oinsio/gnomish-office";

// Requirement: app/connection / Показ связи
/** Показывает, получает ли страница сведения от приложения, и советует, что делать без связи. */
export function ConnectionStatus({ status }: { status: Status }) {
  const { t } = useTranslation();
  return (
    <div role="status" className="connection-status" data-status={status}>
      <span>{t(`connection.${status}`)}</span>
      {status === "lost" && (
        <p>
          {t("connection.advice")} <code>{launchCommand}</code>
        </p>
      )}
    </div>
  );
}
