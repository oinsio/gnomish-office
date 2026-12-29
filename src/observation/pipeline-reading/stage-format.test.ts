import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { translateStage } from "./stage-format.ts";

const plain = "executor: {type: agent-cli}\nadvancement: auto\n";
const stageOf = (text: string) => translateStage("implement", text);
const readFixture = (name: string) =>
  readFileSync(join(import.meta.dirname, "../../../tests/fixtures/law", name), "utf8");
const agent = (name: string | null, model: string | null) => ({ kind: "agent", name, model });

describe("Цель и предел попыток", () => {
  // Scenario: observation/pipeline-reading / Цель и предел попыток названы
  test("Названы в файле этапа", () => {
    const text = `${plain}purpose: Собрать\nautonomy: {attemptLimit: 12}\n`;
    expect(stageOf(text)).toMatchObject({ purpose: "Собрать", attemptLimit: 12 });
  });

  // Scenario: observation/pipeline-reading / Цель и предел попыток названы
  test("Цель в несколько строк известна с переносами", () => {
    expect(stageOf(`${plain}purpose: |-\n  Собрать\n  и проверить\n`)?.purpose).toBe(
      "Собрать\nи проверить",
    );
  });

  // Scenario: observation/pipeline-reading / Цель и предел попыток не названы
  test.each(["", 'purpose: ""\n', "purpose:\n", "purpose: [a]\n"])("Цели нет: %j", (written) => {
    expect(stageOf(plain + written)?.purpose).toBeNull();
  });

  // Scenario: observation/pipeline-reading / Цель и предел попыток не названы
  test.each(["много", "0", "-1", "2.5"])("Предел записан как %s: он среди настроек", (written) => {
    const text = `${plain}autonomy:\n  attemptLimit: ${written}\n`;
    expect(stageOf(text)).toMatchObject({
      attemptLimit: null,
      settings: [
        { name: "advancement", values: ["auto"], comment: null },
        { name: "autonomy.attemptLimit", values: [written], comment: null },
      ],
    });
  });
});

// Scenario: observation/pipeline-reading / Исполнитель в новом и в прежнем виде закона
test.each([
  ["{type: agent-cli, agent: claude, model: sonnet}", agent("claude", "sonnet"), []],
  ["{type: agent-cli, model: opus}", agent(null, "opus"), []],
  ["{type: agent-cli, agent: claude}", agent("claude", null), []],
  ['{type: agent-cli, agent: ""}', agent(null, null), ["agent"]],
  ["{type: api, model: opus}", agent(null, "opus"), []],
  ["{type: program, name: aider}", { kind: "program", name: "aider" }, []],
  [
    "{type: program, name: aider, agent: claude, model: opus}",
    { kind: "program", name: "aider" },
    ["agent", "model"],
  ],
  ["{type: command, command: make}", { kind: "command" }, ["command"]],
  ["{type: robot, name: r2}", { kind: "unknown", word: "robot" }, ["name"]],
])("Исполнитель %s", (written, executor, settings) => {
  const stage = stageOf(`executor: ${written}\nadvancement: auto\n`);
  expect(stage?.executor).toEqual(executor);
  expect(stage?.executorSettings.map(({ name }) => name)).toEqual(settings);
});

describe("Оценка судьи", () => {
  const judgementOf = (lines: string) =>
    stageOf(`${plain}verify:\n  - type: judge\n${lines}`)?.checks[0]?.judgement;

  // Scenario: observation/pipeline-reading / Исполнитель оценки и исполнитель выбора
  test.each([
    ["блок исполнителя", "    executor: {type: agent-cli, agent: claude, model: opus}\n"],
    [
      "ещё и модель рядом",
      "    model: haiku\n    executor: {type: api, agent: claude, model: opus}\n",
    ],
  ])("Исполнитель назван блоком: %s", (_case, lines) => {
    expect(judgementOf(lines)?.executor).toMatchObject({ kind: "agent", model: "opus" });
  });

  // Scenario: observation/pipeline-reading / Исполнитель оценки и исполнитель выбора
  test("Блока исполнителя нет, модель записана рядом с проверкой", () => {
    expect(judgementOf("    model: opus\n    votes: 3\n    criteriaFile: a.md\n")).toEqual({
      executor: agent(null, "opus"),
      votes: 3,
      criteriaPath: "a.md",
    });
  });

  // Scenario: observation/pipeline-reading / Число голосов и предел решений не названы
  test("Не названо ничего", () => {
    expect(judgementOf("")).toEqual({
      executor: agent(null, null),
      votes: null,
      criteriaPath: null,
    });
  });

  test("Исполнитель записан незнакомым образом: он неизвестен, а запись видна", () => {
    const check = stageOf(`${plain}verify:\n  - {type: judge, executor: [a]}\n`)?.checks[0];
    expect(check?.judgement?.executor).toBeNull();
    expect(check?.settings).toEqual([{ name: "executor", values: ["a"], comment: null }]);
  });

  test("У блока исполнителя нет вида: его записи видны вместе с названием блока", () => {
    const check = stageOf(`${plain}verify:\n  - {type: judge, executor: {agent: claude}}\n`)
      ?.checks[0];
    expect(check?.judgement?.executor).toBeNull();
    expect(check?.settings).toEqual([
      { name: "executor.agent", values: ["claude"], comment: null },
    ]);
  });

  test("У других проверок оценки нет, а критерии видны среди настроек", () => {
    const check = stageOf(`${plain}verify:\n  - {type: oracle, criteriaFile: a.md}\n`)?.checks[0];
    expect(check?.judgement).toBeNull();
    expect(check?.settings).toEqual([{ name: "criteriaFile", values: ["a.md"], comment: null }]);
  });
});

// Scenario: observation/pipeline-reading / Настройки этапа, проверки и арбитра
test.each([
  ["type: external, name: build, checkId: b-1, provider: github", ["checkId", "provider"]],
  ["type: external, checkId: b-1, severity: advisory", []],
  ["executor: sonarqube, checkId: quality", ["checkId"]],
  ["type: command, command: make, timeout: 5s", ["timeout"]],
  ["type: judge, model: opus, votes: 3, criteriaFile: a.md, votes2: 1", ["votes2"]],
])("Настройки проверки {%s}", (written, names) => {
  const check = stageOf(`${plain}verify:\n  - {${written}}\n`)?.checks[0];
  expect(check?.settings.map(({ name }) => name)).toEqual(names);
});

describe("Арбитр", () => {
  // Scenario: observation/pipeline-reading / Исполнитель оценки и исполнитель выбора
  test("Выбор делает программа", () => {
    const text = `${plain}decisions:\n  executor: {type: program, name: decider}\n  maxDecisions: 5\n`;
    expect(stageOf(text)?.arbiter).toEqual({
      executor: { kind: "program", name: "decider" },
      decisionLimit: 5,
      rulesPath: null,
      settings: [],
    });
  });

  // Scenario: observation/pipeline-reading / Число голосов и предел решений не названы
  test("Назван только файл правил", () => {
    expect(stageOf(`${plain}decisions:\n  rulesFile: rules.md\n`)?.arbiter).toEqual({
      executor: null,
      decisionLimit: null,
      rulesPath: "rules.md",
      settings: [],
    });
  });

  // Scenario: observation/pipeline-reading / Этап без арбитра, контрольной точки и проверок
  test.each(["", "decisions:\n"])("Арбитра нет: %j", (written) => {
    expect(stageOf(plain + written)).toMatchObject({
      arbiter: null,
      settings: [{ name: "advancement", values: ["auto"], comment: null }],
    });
  });
});

// Scenario: observation/pipeline-reading / Настройки исполнителя работы
// Scenario: observation/pipeline-reading / Настройки этапа, проверки и арбитра
// Scenario: observation/pipeline-reading / Комментарий настройки в две строки
test("Образец с настройками в каждом блоке", () => {
  const stage = stageOf(readFixture("stage-with-settings.yaml"));
  expect(stage).toMatchObject({
    instructionsPath: "stages/implement/instructions.md",
    executorSettings: [
      {
        name: "settings.maxTurns",
        values: ["320"],
        comment: "Ходов агента за круг.\n80 не хватило на задаче 18.",
      },
      { name: "settings.allowedTools", values: ["Read", "Edit", "Bash"], comment: null },
    ],
    settings: [
      {
        name: "outputs",
        values: ["id: implementation-diff"],
        comment: "Что этап оставляет после себя.",
      },
      { name: "advancement", values: ["auto"], comment: null },
    ],
    arbiter: { settings: [{ name: "scope", values: ["stage"], comment: null }] },
  });
  expect(stage?.checks.map(({ settings }) => settings)).toEqual([
    [],
    [{ name: "settings.maxTurns", values: ["240"], comment: null }],
  ]);
  expect(stage?.checks[0]?.command).toBe(readFixture("long-command.txt"));
});

// Scenario: ui/stage-window / Этап без цели и арбитра
test("У этапа записан только переход: он и есть настройка этапа", () => {
  expect(stageOf(plain)?.settings).toEqual([
    { name: "advancement", values: ["auto"], comment: null },
  ]);
});
