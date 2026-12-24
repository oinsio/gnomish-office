import { useTranslation } from "react-i18next";
import type { ConnectionState } from "./connection.ts";
import { ConnectionStatus } from "./connection-transitions.ts";

const launchCommand = "npx github:oinsio/gnomish-office";

export type ConnectionStatusModel = {
  status: ConnectionStatus;
  text: string;
  /** Почему сведений нет, хотя связь есть. */
  troubleText: string | undefined;
  /** Что делать, когда связи нет или страница не понимает приложение. */
  advice: { text: string; command: string } | undefined;
};

// Requirement: app/connection / Показ связи
// Requirement: app/connection / Страница старее приложения
/** Получает ли страница сведения от приложения. */
export function useConnectionStatus({
  status,
  isListUnclear,
}: Pick<ConnectionState, "status" | "isListUnclear">): ConnectionStatusModel {
  const { t } = useTranslation();
  const shown = { status, text: t(`connection.${status}`) };

  if (status === ConnectionStatus.lost) {
    const advice = { text: t("connection.advice"), command: launchCommand };
    return { ...shown, troubleText: undefined, advice };
  }
  if (isListUnclear) {
    const advice = { text: t("connection.restartAdvice"), command: launchCommand };
    return { ...shown, troubleText: t("connection.unclearList"), advice };
  }
  return { ...shown, troubleText: undefined, advice: undefined };
}
