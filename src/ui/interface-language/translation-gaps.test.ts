import { expect, test } from "vitest";
import { buildLocales, type Locale } from "./locale.ts";
import { findSetTextGaps, findTranslationGaps } from "./translation-gaps.ts";

function locale(code: string, texts: object, baseLanguage = code): Locale {
  const _meta = { code, name: code, nativeName: code, baseLanguage, emoji: "🏳️" };
  const [built] = buildLocales({ [`${code}.json`]: { _meta, ...texts } });
  if (!built) throw new Error(`Язык ${code} не собрался`);
  return built;
}

const english = locale("en", {
  connection: { lost: "Disconnected", stale: "{{name}} was received at {{time}}" },
});
const stale = "В {{time}} получено {{name}}";
const lost = "Связи нет";

const tasks = locale("en", { tasks_one: "One task", tasks_other: "{{count}} tasks" });
const places = locale("en", {
  place_ordinal_one: "{{count}}st",
  place_ordinal_two: "{{count}}nd",
  place_ordinal_few: "{{count}}rd",
  place_ordinal_other: "{{count}}th",
});

test("Полный перевод с другим порядком подстановок подходит", () => {
  expect(findTranslationGaps(locale("ru", { connection: { lost, stale } }), english)).toEqual([]);
});

// Scenario: ui/interface-language / В русском потерян текст
test.each([
  ["текста нет", { stale }],
  ["текст пустой", { stale, lost: " " }],
])("В русском потерян текст: %s", (_case, connection) => {
  expect(findTranslationGaps(locale("ru", { connection }), english)).toEqual([
    "ru.json: нет текста connection.lost",
  ]);
});

// Scenario: ui/interface-language / Подстановка названа по-другому
test.each([
  ["опечатка", "В {{tme}} получено {{name}}", "name, tme"],
  ["подстановка потеряна", "Получено {{name}}", "name"],
])("Подстановка названа по-другому: %s", (_case, wrong, found) => {
  const russian = locale("ru", { connection: { lost, stale: wrong } });
  expect(findTranslationGaps(russian, english)).toEqual([
    `ru.json: в тексте connection.stale подстановки [${found}], а в английском [name, time]`,
  ]);
});

// Scenario: ui/interface-language / Диалекту хватает части текстов
test("Диалекту хватает части текстов, но лишний текст назван", () => {
  const dialect = locale("ru-x-gnome", { connection: { lost, gone: "Ушла" } }, "ru");
  expect(findTranslationGaps(dialect, english)).toEqual([
    "ru-x-gnome.json: лишний текст connection.gone",
  ]);
});

// Scenario: ui/interface-language / Наборы форм у языков разные
test.each([
  ["en", tasks.texts, tasks],
  ["de", { tasks_one: "Eine Aufgabe", tasks_other: "{{count}} Aufgaben" }, tasks],
  [
    "ru",
    {
      tasks_zero: "Задач нет",
      tasks_one: "{{count}} задача",
      tasks_few: "{{count}} задачи",
      tasks_many: "{{count}} задач",
      tasks_other: "{{count}} задачи",
    },
    tasks,
  ],
  ["ru", { place_ordinal_other: "{{count}}-е место" }, places],
])("Наборы форм у языков разные: %s, случай %#", (code, texts, original) => {
  expect(findTranslationGaps(locale(code, texts), original)).toEqual([]);
});

// Scenario: ui/interface-language / В русском не хватает формы
test("В русском не хватает формы", () => {
  const russian = locale("ru", { tasks_one: "Задача", tasks_other: "Задачи" });
  expect(findTranslationGaps(russian, tasks)).toEqual([
    "ru.json: нет текста tasks_few",
    "ru.json: нет текста tasks_many",
  ]);
});

test("Форма, которой в языке нет, лишняя", () => {
  const german = locale("de", { tasks_one: "Eine", tasks_few: "Paar", tasks_other: "Viele" });
  expect(findTranslationGaps(german, tasks)).toEqual(["de.json: лишний текст tasks_few"]);
});

const setTexts = { name: "Robots", phrases: { stopped: { 1: "Off", 2: "Out of power" } } };
const robotPhrases = (stopped: Record<string, string>) => ({
  name: "Роботы",
  phrases: { stopped },
});

// Scenario: ui/interface-language / В наборе потеряна русская фраза
// Scenario: ui/interface-language / В наборе лишняя русская фраза
test.each([
  ["потеряна", { 1: "Выключены" }, "нет текста phrases.stopped.2"],
  ["лишняя", { 1: "а", 2: "б", 3: "в" }, "лишний текст phrases.stopped.3"],
])("Русская фраза набора: %s", (_case, stopped, gap) => {
  const russian = locale("ru", robotPhrases(stopped));
  expect(findSetTextGaps("robots", russian, setTexts)).toEqual([`Набор robots, ru.json: ${gap}`]);
});

test("Диалекту хватает части фраз набора", () => {
  const dialect = locale("ru-x-gnome", robotPhrases({ 2: "Сели батарейки" }), "ru");
  expect(findSetTextGaps("robots", dialect, setTexts)).toEqual([]);
});
