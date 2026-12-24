import { useTranslation } from "react-i18next";
import { ConnectionStatus } from "./link-transitions.ts";
import type { LinkState } from "./server-link.ts";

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
}: Pick<LinkState, "status" | "isListUnclear">): ConnectionStatusModel {
  const { t } = useTranslation();
  const isLost = status === ConnectionStatus.lost;
  const isUnclear = isListUnclear && !isLost;
  const adviceText = isUnclear ? t("connection.restartAdvice") : t("connection.advice");
  return {
    status,
    text: t(`connection.${status}`),
    troubleText: isUnclear ? t("connection.unclearList") : undefined,
    advice: isLost || isUnclear ? { text: adviceText, command: launchCommand } : undefined,
  };
}
