import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vitest";

const biome = resolve("node_modules/.bin/biome");

/** Проверяет текст настройками проекта в отдельной папке, чтобы не класть пробный файл в код. */
function lint(code: string, path = "src/probe.ts"): string {
  const folder = mkdtempSync(join(tmpdir(), "code-limits-"));
  onTestFinished(() => rmSync(folder, { recursive: true }));
  copyFileSync("biome.json", join(folder, "biome.json"));
  copyFileSync(".gitignore", join(folder, ".gitignore"));
  cpSync("tools/named-strings", join(folder, "tools/named-strings"), { recursive: true });
  copyFileSync("tools/translated-state.grit", join(folder, "tools/translated-state.grit"));
  copyFileSync("tools/tracker-names.grit", join(folder, "tools/tracker-names.grit"));
  mkdirSync(join(folder, dirname(path)), { recursive: true });
  writeFileSync(join(folder, path), code);
  const { stdout, stderr } = spawnSync(biome, ["lint"], { cwd: folder, encoding: "utf8" });
  return stdout + stderr;
}

const repeat = (count: number, line: (index: number) => string) =>
  Array.from({ length: count }, (_, index) => line(index)).join("\n");

const functionOfLines = (count: number) =>
  `export function probe(log: () => void) {\n${repeat(count, () => "  log();")}\n}\n`;

const nestedConditions = `export function probe(a: number) {
  if (a > 1) { if (a > 2) { if (a > 3) { if (a > 4) { if (a > 5) { return 1; } } } } }
  return 0;
}
`;

test.each([
  ["запутанность функции", nestedConditions, "noExcessiveCognitiveComplexity"],
  ["длина функции", functionOfLines(60), "noExcessiveLinesPerFunction"],
  ["длина файла", repeat(301, (n) => `export const probe${n} = ${n};`), "noExcessiveLinesPerFile"],
  [
    "число параметров",
    "export const probe = (a: number, b: number, c: number, d: number, e: number) => a + b + c + d + e;\n",
    "useMaxParams",
  ],
])("Превышен предел: %s", (_limit, code, rule) => {
  expect(lint(code)).toContain(rule);
});

test("Длина функции в тестах не ограничена", () => {
  expect(lint(functionOfLines(60), "src/probe.test.ts")).not.toContain(
    "noExcessiveLinesPerFunction",
  );
});

test.each([
  ["отключён", "test.skip", "noSkippedTests"],
  ["запускается в одиночку", "test.only", "noFocusedTests"],
])("Тест %s", (_state, call, rule) => {
  expect(lint(`${call}("probe", () => {});\n`, "src/probe.test.ts")).toContain(rule);
});

test.each([
  ["время мимо общих часов", "export const now = () => new Date();\n", "noRestrictedGlobals"],
  ["число без имени", "export const isLong = (size: number) => size > 42;\n", "noMagicNumbers"],
])("Нельзя: %s", (_ban, code, rule) => {
  expect(lint(code)).toContain(rule);
});

const unnamedInComparison = "Строка в сравнении без имени";
const unnamedInCase = "Строка в case без имени";
const unnamedAddress = "Адрес внутри функции без имени";
const comparison = (condition: string) =>
  `export const probe = (state: unknown) => ${condition};\n`;
const choice = `export function probe(state: string) {
  switch (state) {
    case "active":
      return 1;
    default:
      return 0;
  }
}
`;

test.each([
  ["справа", comparison('state === "active"'), unnamedInComparison],
  ["слева", comparison('"active" !== state'), unnamedInComparison],
  ["в обратных кавычках", comparison("state === `active`"), unnamedInComparison],
  ["в case", choice, unnamedInCase],
  ["адрес запроса", 'export const probe = () => fetch("/api/x");\n', unnamedAddress],
  [
    "адрес сайта",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: это текст пробного файла
    "export function probe(host: string) {\n  return `http://${host}`;\n}\n",
    unnamedAddress,
  ],
])("Нужно имя строке: %s", (_place, code, message) => {
  expect(lint(code)).toContain(message);
  expect(lint(code, "src/probe.test.ts")).not.toContain(message);
});

test.each([
  ["пустая строка", comparison('state === ""')],
  ["проверка типа", comparison('typeof state === "string"')],
  ["именованное значение", `const active = "active";\n${comparison("state === active")}`],
  ["адрес в константе", 'export const Address = { health: "/api/health" } as const;\n'],
])("Строке не нужно имя: %s", (_place, code) => {
  expect(lint(code)).not.toContain("без имени");
});

const translatedState = "Готовый текст в состоянии";
const afterAnswer = (action: string) =>
  `export async function probe(ask: () => Promise<string>) {\n  const answer = await ask();\n  ${action};\n}\n`;

test.each([
  ["перевод", 'setText(t("hiding.hide"))'],
  ["перевод через i18n", 'setText(i18n.t("hiding.hide"))'],
  ["функция, которой передан переводчик", "setRefusal(describeRefusal(answer, t))"],
  ["перевод внутри объекта", 'setAnnouncement({ text: t("hiding.hide") })'],
  ["перевод внутри выбора", 'setText(answer ? t("hiding.hide") : undefined)'],
])("В состояние записан готовый текст: %s", (_kind, action) => {
  expect(lint(afterAnswer(action))).toContain(translatedState);
  expect(lint(afterAnswer(action), "src/probe.test.ts")).not.toContain(translatedState);
});

test.each([
  ["в состоянии сам ответ", "setRefusal({ id: 1, answer })"],
  ["перевод не попадает в состояние", "show(describeRefusal(answer, t))"],
  ["буквой t назван другой предмет", "setNames(tasks.map((t) => t.name))"],
  ["таймер", 'setTimeout(() => show(t("hiding.hide")), pauseMs)'],
])("Готового текста в состоянии нет: %s", (_kind, action) => {
  expect(lint(afterAnswer(action))).not.toContain(translatedState);
});

const trackerNamed = "Название трекера вне его адаптера";

test.each([
  ["строка", 'export const kind = "github";\n'],
  ["шаблон", "export const kind = (id: string) => `github:$" + "{id}`;\n"],
  ["выражение", "export const kind = /^github:/;\n"],
])("Название трекера знает только его адаптер: %s", (_kind, code) => {
  expect(lint(code, "src/ui/probe.ts")).toContain(trackerNamed);
  expect(lint(code, "src/tracker/task-link.ts")).toContain(trackerNamed);
  expect(lint(code, "src/tracker/github/task-link.ts")).not.toContain(trackerNamed);
});
