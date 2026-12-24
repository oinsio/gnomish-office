import { expect, test } from "vitest";
import {
  all,
  append,
  bellSpec,
  domain,
  launchSpec,
  placeOf,
  problemsAfter,
  proposal,
  replace,
} from "../../tests/fixtures/link-problems.ts";

const requirements = "## Требования\n\n";
const addItem = (item: string) => replace(proposal, requirements, `${requirements}${item}\n`);
const cover = (id: string) => replace(bellSpec, "**: FR1,", `**: FR1, ${id},`);
const messages = (problems: { message: string }[]) => problems.map(({ message }) => message);

// Scenario: tooling/requirement-links / Все номера верны
test("Все номера верны: в предложении есть номера всех видов", () => {
  const change = all(
    addItem("- **UX1** (G1) Звонок слышно."),
    addItem("- **NFR-PE1** (G1) Гном звонит не позже чем через секунду."),
    replace(proposal, "Открытых вопросов нет.", "- **Q1** Нужен ли второй звонок?"),
    cover("UX1, NFR-PE1"),
  );
  expect(problemsAfter(change)).toEqual([]);
});

// Scenario: tooling/requirement-links / Ошибка в номере
test("Ошибка в номере: неизвестный код качества", () => {
  const change = addItem("- **NFR-XX1** (G1) Звонок красивый.");
  expect(problemsAfter(change)).toEqual([
    {
      ...placeOf(change, proposal, "NFR-XX1"),
      message: "Префикса номера NFR-XX1 нет в словаре.",
    },
  ]);
});

// Scenario: tooling/requirement-links / Требование забыли в спецификации
test("Требование забыли в спецификации: по ошибке на каждое", () => {
  const change = all(
    addItem("- **UX1** (G1) Звонок слышно."),
    addItem("- **NFR-PE1** (G1) Гном звонит сразу."),
  );
  expect(messages(problemsAfter(change))).toEqual([
    "На NFR-PE1 не ссылается ни одно требование спецификаций add-bell.",
    "На UX1 не ссылается ни одно требование спецификаций add-bell.",
  ]);
});

const removal = (links: string) => (files: Map<string, string>) =>
  files.set(
    "openspec/changes/add-bell/specs/app/launch/spec.md",
    `# Запуск\n\n## REMOVED Requirements\n\n### Requirement: Запуск без браузера\n${links}`,
  );

// Scenario: tooling/requirement-links / Требование выполнено удалением
test("Требование выполнено удалением: удаляемое ссылается на номер, которого нет", () => {
  const change = removal("**Implements**: FR9 of add-bell\n");
  expect(messages(problemsAfter(change))).toEqual([
    "Требование «Запуск без браузера» ссылается на FR9, а в изменении add-bell такого требования нет.",
  ]);
});

// Scenario: tooling/requirement-links / Качество проверяется другим способом
test("Качество проверяется другим способом: способ не назван", () => {
  const change = addItem("- **NFR-MA1** (G1) Звонок легко заменить. Чем проверяется: .");
  expect(messages(problemsAfter(change))).toEqual([
    "На NFR-MA1 не ссылается ни одно требование спецификаций add-bell.",
  ]);
});

// Scenario: tooling/requirement-links / Источник в архивном изменении
test("Источник в архивном изменении: проверены все номера через запятую и точку с запятой", () => {
  const link = (text: string) => replace(launchSpec, "FR2, BR1 of launch-app", text);
  expect(problemsAfter(link("FR1, BR1 of launch-app; FR2 of add-bell"))).toEqual([]);
  expect(messages(problemsAfter(link("FR7, BR8 of launch-app; FR9 of add-bell")))).toEqual([
    "Требование «Запуск без браузера» ссылается на FR7, а в изменении launch-app такого требования нет.",
    "Требование «Запуск без браузера» ссылается на BR8, а в изменении launch-app такого требования нет.",
    "Требование «Запуск без браузера» ссылается на FR9, а в изменении add-bell такого требования нет.",
  ]);
});

// Scenario: tooling/requirement-links / Изменение удаляет требование
test("Изменение удаляет требование: у добавленного рядом источник обязателен", () => {
  const change = removal(
    "\n## ADDED Requirements\n\n### Requirement: Тихий запуск\nОн должен (MUST) быть тихим.\n",
  );
  expect(messages(problemsAfter(change))).toEqual([
    "У требования «Тихий запуск» нет строки об источнике.",
  ]);
});

// Scenario: tooling/requirement-links / Ошибка в ссылке на источник
test.each([
  ["цель", "G1 of launch-app"],
  ["у второго номера не названо изменение", "FR1 of launch-app; FR2"],
  ["строка кончается лишней точкой с запятой", "FR1 of launch-app;"],
])("Ошибка в ссылке на источник: %s", (_case, link) => {
  const change = replace(launchSpec, "FR2, BR1 of launch-app", link);
  expect(problemsAfter(change)).toHaveLength(1);
});

// Scenario: tooling/requirement-links / Ошибка в ссылке на источник
test("Ошибка в ссылке на источник: сообщение о двух строках не говорит, что строки нет", () => {
  const source = "**Implements**: FR2, BR1 of launch-app\n";
  const change = replace(launchSpec, source, source + source);
  expect(messages(problemsAfter(change))).toEqual([
    "У требования «Запуск без браузера» несколько строк об источнике.",
  ]);
});

// Scenario: tooling/requirement-links / Название повторилось
test("Название повторилось внутри спецификации изменения", () => {
  const change = replace(bellSpec, "Scenario: Тихий звонок", "Scenario: Гном звонит в колокольчик");
  expect(problemsAfter(change)).toContainEqual({
    file: bellSpec,
    line: 19,
    message: "Название «Гном звонит в колокольчик» стоит у нескольких сценариев, строки 10 и 19.",
  });
});

// Scenario: tooling/requirement-links / Комментарий записан с опечаткой
test.each([
  ["цель без номера", proposal, "- Человек отдыхает.", "## Цели\n\n"],
  ["вложенный пункт без номера", proposal, "  - Ещё громче.", "Громкость звонка можно убавить.\n"],
  ["правило без номера", domain, "| | Звонок громкий | Гном |", "|---|---|---|\n"],
])("В документе не разобрать строку: %s", (_case, path, line, after) => {
  const change = replace(path, after, `${after}${line}\n`);
  expect(problemsAfter(change)).toEqual([
    { ...placeOf(change, path, line), message: `Не понимаю строку «${line.trim()}».` },
  ]);
});

// Scenario: tooling/requirement-links / Комментарий записан с опечаткой
test("В спецификации не разобрать строку об источнике без двоеточия", () => {
  const change = replace(launchSpec, "**Implements**: FR1", "**Implements** FR1");
  expect(problemsAfter(change)).toEqual([
    {
      ...placeOf(change, launchSpec, "**Implements** FR1"),
      message:
        "У требования «Запуск одной командой» не понимаю строку «**Implements** FR1 of launch-app».",
    },
  ]);
});

// Scenario: tooling/requirement-links / Пример внутри документа
test("Пример внутри документа: комментарий HTML требованием не считается", () => {
  expect(problemsAfter(addItem("<!--\n- **FR9** (G1) Пример\n-->"))).toEqual([]);
});

test("Незакрытый блок кода не прячет остаток документа", () => {
  const change = all(addItem("```markdown"), append(proposal, "\n- Пункт без номера\n"));
  expect(problemsAfter(change)).toHaveLength(1);
});

// Scenario: tooling/requirement-links / Требование забыли в спецификации
test("Требование забыли в спецификации: тот же номер назван у другого изменения", () => {
  const change = replace(bellSpec, "FR2 of add-bell", "FR2 of launch-app");
  expect(messages(problemsAfter(change))).toEqual([
    "На FR2 не ссылается ни одно требование спецификаций add-bell.",
  ]);
});

// Scenario: tooling/requirement-links / Ошибка в номере
test("Ошибка в номере: одна из двух целей не существует", () => {
  const change = replace(proposal, "- **FR2** (G1)", "- **FR2** (G1, G9)");
  expect(messages(problemsAfter(change))).toEqual([
    "Требование FR2 называет цель G9, которой нет.",
  ]);
});

// Scenario: tooling/requirement-links / Источник в архивном изменении
test("Источник в архивном изменении, которое ещё не разложено по годам и месяцам", () => {
  const change = (files: Map<string, string>) => {
    const old = "openspec/changes/archive/2026/12/2026-12-24-launch-app/";
    for (const name of ["proposal.md", "domain.md"]) {
      files.set(
        `openspec/changes/archive/2026-12-24-launch-app/${name}`,
        files.get(old + name) ?? "",
      );
      files.delete(old + name);
    }
  };
  expect(problemsAfter(change)).toEqual([]);
});

// Scenario: tooling/requirement-links / Две ошибки сразу
test("Ошибки идут по файлам, а внутри файла по строкам", () => {
  const change = all(
    replace(proposal, "- **FR2** (G1)", "- **FR2**"),
    replace(launchSpec, "FR2, BR1 of", "FR9 of"),
    replace(proposal, "Открытых вопросов нет.", "- Пункт без номера"),
    replace(proposal, "- **FR1** (G1)", "- **FR1**"),
  );
  const places = problemsAfter(change).map(({ file, line }) => ({ file, line }));
  expect(places).toEqual([
    // Последнее требование цель не называет, поэтому первой стоит ошибка о самой цели.
    { file: proposal, line: 11 },
    { file: proposal, line: 19 },
    { file: proposal, line: 20 },
    { file: proposal, line: 28 },
    { file: launchSpec, line: 29 },
  ]);
});
