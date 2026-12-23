import { useTranslation } from "react-i18next";
import { ConnectionStatus } from "./server-link.ts";

const launchCommand = "npx github:oinsio/gnomish-office";

export type ConnectionStatusModel = {
  status: ConnectionStatus;
  text: string;
  /** Что делать, когда связи нет. */
  advice: { text: string; command: string } | undefined;
};

// Requirement: app/connection / Показ связи
/** Получает ли страница сведения от приложения. */
export function useConnectionStatus(status: ConnectionStatus): ConnectionStatusModel {
  const { t } = useTranslation();
  const advice = { text: t("connection.advice"), command: launchCommand };
  return {
    status,
    text: t(`connection.${status}`),
    advice: status === ConnectionStatus.lost ? advice : undefined,
  };
}
