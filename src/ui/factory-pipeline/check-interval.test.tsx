// @vitest-environment jsdom
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { factoryList } from "../../../tests/fixtures/factory-lists.ts";
import {
  chooseEnglish,
  factoryDetails,
  openSettings,
} from "../../../tests/fixtures/show-office.tsx";

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const pipelinesWith = (checkIntervalSeconds: number, brokenSettingsFile: string | null = null) => ({
  factories: [],
  checkIntervalSeconds,
  brokenSettingsFile,
});
const news = { list: factoryList([]), details: factoryDetails([]), pipelines: pipelinesWith(60) };
const field = (name = "Проверять этапы каждые секунд") =>
  screen.getByRole<HTMLInputElement>("textbox", { name });
const saveButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Сохранить" });
const refusal = () => screen.queryByRole("alert")?.textContent;
const wrong = "Промежуток должен быть целым числом от 10 до 3600 секунд.";

// Scenario: ui/factory-pipeline / Поле показывает промежуток сверки
// Scenario: ui/factory-pipeline / Человек меняет промежуток сверки в настройках
test.each([
  ["ru", "Проверять этапы каждые секунд"],
  ["en", "Check the stages every seconds"],
])("Поле названо своей подписью на языке %s", (language, name) => {
  openSettings({ ...news, language });
  expect(field(name).value).toBe("60");
});

// Scenario: ui/factory-pipeline / Промежуток сверки не годится
test.each([
  ["", ""],
  ["10.0", "10.0"],
  ["1e2", "1e2"],
  ["300", 300],
])("Набрано %j: приложение получает %j, а числа оно не додумывает", async (typed, sent) => {
  const setCheckInterval = vi.fn(async () => ({ outcome: "refused" as const }));
  const { user } = openSettings({ ...news, requests: { setCheckInterval } });
  await user.clear(field());
  await user.type(field(), `${typed}{Enter}`);
  expect(setCheckInterval).toHaveBeenCalledExactlyOnceWith(sent);
  expect(refusal()).toBe(wrong);
  expect(field().value).toBe(typed);
});

// Scenario: ui/factory-pipeline / Промежуток сверки не годится
test("После отказа человек вводит другое значение: сообщение об отказе пропало", async () => {
  const setCheckInterval = async () => ({ outcome: "refused" as const });
  const { user } = openSettings({ ...news, requests: { setCheckInterval } });
  await user.type(field(), "000{Enter}");
  expect(refusal()).toBe(wrong);
  await user.clear(field());
  await user.type(field(), "300");
  expect(refusal()).toBeUndefined();
});

// Scenario: ui/factory-pipeline / Человек меняет промежуток сверки в настройках
test("Промежуток сменили на другой странице, пока человек набирает своё", async () => {
  const setCheckInterval = async () => ({ outcome: "accepted" as const });
  const { user, update } = openSettings({ ...news, requests: { setCheckInterval } });
  await user.clear(field());
  await user.type(field(), "120");
  update({ pipelines: pipelinesWith(300) });
  expect(field().value).toBe("120");
  await user.click(saveButton());
  update({ pipelines: pipelinesWith(120) });
  update({ pipelines: pipelinesWith(900) });
  expect(field().value).toBe("900");
});

test("Пока приложение отвечало, человек набрал другое: оно не затирается", async () => {
  const answer = Promise.withResolvers<{ outcome: "accepted" }>();
  const { user } = openSettings({ ...news, requests: { setCheckInterval: () => answer.promise } });
  await user.type(field(), "0{Enter}");
  await user.type(field(), "1");
  await act(async () => answer.resolve({ outcome: "accepted" }));
  expect(field().value).toBe("6001");
});

// Scenario: ui/factory-pipeline / Промежуток сверки не удалось сохранить
test.each([
  [
    { outcome: "notSaved", file: "/settings.json" },
    "Не удалось сохранить промежуток в файл /settings.json. Действует прежний.",
  ],
  [
    { outcome: "fileBroken", file: "/settings.json" },
    "Файл /settings.json с настройками приложения не читается или содержит ошибку. Пока его не исправят, менять промежуток сверки нельзя.",
  ],
  [{ outcome: "noAnswer" }, "Приложение не ответило. Попробуйте ещё раз."],
] as const)("Сохранить не удалось: %j", async (answer, text) => {
  const setCheckInterval = async () => answer;
  const { user } = openSettings({ ...news, requests: { setCheckInterval } });
  await user.type(field(), "0{Enter}");
  expect(refusal()).toBe(text);
  expect(field().value).toBe("600");
});

// Scenario: ui/interface-language / Человек выбирает английский
test("После отказа сохранить промежуток человек выбирает английский: отказ переведён", async () => {
  const setCheckInterval = async () => ({ outcome: "notSaved" as const, file: "/settings.json" });
  const { user } = openSettings({ ...news, requests: { setCheckInterval } });
  await user.type(field(), "0{Enter}");
  await chooseEnglish(user);
  expect(refusal()).toBe(
    "The interval could not be saved to the file /settings.json. The previous one stays in effect.",
  );
});

// Scenario: ui/factory-pipeline / Промежуток сверки не удалось сохранить
test("Файл с настройками испорчен: поле недоступно, файл назван", () => {
  openSettings({ ...news, pipelines: pipelinesWith(60, "/settings.json") });
  expect([field().disabled, saveButton().disabled]).toEqual([true, true]);
  expect(screen.getByText(/^Файл \/settings\.json с настройками приложения/)).toBeTruthy();
});

// Scenario: ui/factory-pipeline / Промежуток сверки без связи
test("Связь вернулась: поле снова доступно, а набранное на месте", async () => {
  const { user, update } = openSettings(news);
  await user.type(field(), "0");
  update({ isConnected: false });
  expect([field().disabled, saveButton().disabled]).toEqual([true, true]);
  const reason = "Менять промежуток сверки этапов можно, только когда есть связь с приложением.";
  expect(screen.getByText(reason)).toBeTruthy();
  update({ isConnected: true });
  expect([field().disabled, saveButton().disabled]).toEqual([false, false]);
  expect(field().value).toBe("600");
});
