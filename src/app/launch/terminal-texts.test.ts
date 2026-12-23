import { expect, test } from "vitest";
import { readTerminalTexts } from "./terminal-texts.ts";

// Scenario: app/launch / Система на русском
// Scenario: app/launch / Языка системы нет в приложении
test.each([
  ["Система на русском", "ru-RU", "Цех открыт: http://127.0.0.1:4747"],
  ["Языка системы нет в приложении", "fr-FR", "The workshop is open: http://127.0.0.1:4747"],
])("%s", async (_scenario, systemLanguage, message) => {
  const { t } = await readTerminalTexts("src/ui/locales", systemLanguage);
  expect(t("terminal.opened", { address: "http://127.0.0.1:4747" })).toBe(message);
});

// Scenario: app/launch / Порт задан неверно
test("Сообщение о неверном порте называет переменную и значение", async () => {
  const { t } = await readTerminalTexts("src/ui/locales", "ru");
  expect(t("terminal.wrongSetting.GNOMISH_OFFICE_PORT", { value: "abc" })).toBe(
    "GNOMISH_OFFICE_PORT должна быть целым числом от 1 до 65535, а сейчас равна abc.",
  );
});
