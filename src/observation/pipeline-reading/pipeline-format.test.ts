import { readFileSync } from "node:fs";
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  pipelineFiles,
  simplePipeline,
  stageFile,
  type WrittenCheck,
} from "../../../tests/fixtures/pipeline-files.ts";
import type { Pipeline } from "../../workshop/pipeline.ts";
import {
  readNewTaskBranch,
  readStageNames,
  readWorkLimit,
  translateStages,
} from "./pipeline-format.ts";

const agent = "executor: {type: agent-cli}\nadvancement: auto\n";

/** Переводит один этап `implement` из текста его файла. */
const translateStage = (text: string) =>
  translateStages(["implement"], new Map([[".gnomish/stages/implement/stage.yaml", text]]));
const stageOf = (text: string) => (translateStage(text) as Pipeline).stages[0];
const checksOf = (checks: WrittenCheck[]) =>
  stageOf(stageFile({ executor: { type: "agent-cli" }, checks }))?.checks ?? [];

const broken = (file: string) => ({ reason: "brokenFile", file });
const brokenStage = broken(".gnomish/stages/implement/stage.yaml");

describe("Образец настроек настоящего проекта", () => {
  const read = (path: string) =>
    readFileSync(
      join(import.meta.dirname, "../../../tests/fixtures/factory-files/gnomish", path),
      "utf8",
    );
  const names = readStageNames({ config: read("config.yaml"), pipeline: read("pipeline.yaml") });

  // Scenario: observation/pipeline-reading / Конвейер из основной ветки
  test("Десять этапов в порядке образца", () => {
    expect(names).toEqual([
      "specify",
      "review-specs",
      "fix-specs",
      "implement",
      "review-code",
      "fix-code",
      "archive",
      "cleanup",
      "deliver",
      "usage-report",
    ]);
  });

  test("Этап implement: агент и проверки, названные по комментариям", () => {
    const stage = stageOf(read("stages/implement/stage.yaml"));
    expect(stage).toMatchObject({ name: "implement", executor: { kind: "agent" } });
    expect(stage?.checks.slice(0, 3)).toMatchObject([
      {
        label: "The worktree starts without node_modules; idempotent and fast once installed",
        keeper: "kitten",
        command: "pnpm install --frozen-lockfile --prefer-offline",
      },
      { label: "Every task of the active change is ticked" },
      {
        label:
          "Files this branch added or changed under packages/client/src stay under the 300-line hard cap",
      },
    ]);
  });
});

// Scenario: workshop/pipeline / Вид исполнителя
// Scenario: workshop/pipeline / Исполнитель незнакомого вида
test.each([
  ["{type: agent-cli}", { kind: "agent", name: null, model: null }],
  ["{type: api, name: claude}", { kind: "agent", name: null, model: null }],
  ["{type: command, command: make}", { kind: "command" }],
  ["{type: program, name: aider}", { kind: "program", name: "aider" }],
  ["{type: robot, name: r2}", { kind: "unknown", word: "robot" }],
])("Исполнитель %s", (executor, expected) => {
  expect(stageOf(`executor: ${executor}\nadvancement: auto\n`)?.executor).toEqual(expected);
});

// Scenario: observation/pipeline-reading / Этап с арбитром и контрольной точкой
test.each([
  ["auto", false],
  ["manual", true],
])("Переход к следующему этапу назван %s", (word, hasCheckpoint) => {
  const text = `executor: {type: api}\nadvancement: ${word}\n`;
  expect(stageOf(text)).toMatchObject({ hasCheckpoint, arbiter: null });
});

// Scenario: observation/pipeline-reading / Этап с арбитром и контрольной точкой
test("Незнакомые ключи известны как настройки, а арбитр назначен, если есть ключ decisions", () => {
  const text = `${agent}mood: good\ndecisions:\n  rulesFile: no-such-file.md\n  magic: 7\n`;
  expect(translateStage(text)).toEqual({
    stages: [
      {
        name: "implement",
        purpose: null,
        executor: { kind: "agent", name: null, model: null },
        executorSettings: [],
        attemptLimit: null,
        instructionsPath: null,
        checks: [],
        arbiter: {
          executor: null,
          decisionLimit: null,
          rulesPath: "no-such-file.md",
          settings: [{ name: "magic", values: ["7"], comment: null }],
        },
        hasCheckpoint: false,
        settings: [
          { name: "advancement", values: ["auto"], comment: null },
          { name: "mood", values: ["good"], comment: null },
        ],
      },
    ],
  });
});

// Scenario: observation/pipeline-reading / Этап без арбитра, контрольной точки и проверок
test.each(["", "verify: []\n", "verify:\n"])("Проверок нет, если в файле %j", (verify) => {
  expect(stageOf(agent + verify)?.checks).toEqual([]);
});

// Scenario: observation/pipeline-reading / Проверки этапа по порядку
test("Шесть проверок разных видов стоят в порядке файла и сохраняют имена фабрики", () => {
  const checks = checksOf([
    { lines: ["type: builtin", "name: files-exist"] },
    { lines: ["type: external", "checkId: build", "provider: github"] },
    { lines: ["executor: sonarqube", "checkId: quality"] },
    { lines: ["type: judge", "criteriaFile: criteria.md"] },
    { lines: ["type: oracle", "name: delphi"] },
    { lines: ["type: command", "command: npm test"] },
  ]);
  expect(checks.map(({ kind, kindWord, givenName }) => [kind, kindWord, givenName])).toEqual([
    ["builtIn", "builtin", "files-exist"],
    ["external", "external", "build"],
    ["separate", "executor", "sonarqube"],
    ["judgement", "judge", null],
    [null, "oracle", "delphi"],
    ["command", "command", null],
  ]);
  expect(checks.map(({ command }) => command)).toEqual([null, null, null, null, null, "npm test"]);
});

describe("Комментарий над проверкой", () => {
  const labels = (verify: string) => stageOf(agent + verify)?.checks.map(({ label }) => label);

  // Scenario: observation/pipeline-reading / Проверки этапа по порядку
  test("Комментарии стоят над первой и третьей: вторая не получает ничего", () => {
    const verify = `verify:
  # Первая. Подробности
  - type: judge
  - type: judge
  # Третья
  # в две строки
  - type: judge
`;
    expect(labels(verify)).toEqual(["Первая", null, "Третья в две строки"]);
  });

  // Scenario: observation/pipeline-reading / Проверки этапа по порядку
  test.each([
    ["над первой проверкой", "verify:\n  # Чужой\n\n  - type: judge\n", [null]],
    [
      "над второй проверкой",
      "verify:\n  - type: judge\n  # Чужой\n\n  - type: judge\n",
      [null, null],
    ],
  ])("Между комментарием и проверкой пустая строка, %s", (_case, verify, expected) => {
    expect(labels(verify)).toEqual(expected);
  });

  test.each([
    ["комментарий в той же строке", "verify:\n  - type: judge # Рядом\n", [null]],
    [
      "комментарий в строке прежней проверки",
      "verify:\n  - type: judge # Рядом\n  - type: judge\n",
      [null, null],
    ],
    ["два знака решётки", "verify:\n  ## Важно\n  - type: judge\n", ["Важно"]],
    ["комментарий над словом verify", "# Все проверки\nverify:\n  - type: judge\n", [null]],
    ["список в одну строку", "# Все проверки\nverify: [{type: judge}]\n", [null]],
    ["черта на отдельной строке", "verify:\n  # Отдельно\n  -\n    type: judge\n", ["Отдельно"]],
    ["список без отступа", "verify:\n# Без отступа\n- type: judge\n", ["Без отступа"]],
    [
      "комментарий внутри проверки",
      "verify:\n  - type: judge\n    # Внутри\n  - type: judge\n",
      [null, "Внутри"],
    ],
  ])("%s", (_case, verify, expected) => {
    expect(labels(verify)).toEqual(expected);
  });
});

// Scenario: observation/pipeline-reading / Проверка только советует
test.each([
  [["severity: advisory"], true],
  [["severity: blocking"], false],
  [[], false],
])("Пометка %j", (marks, isAdvisory) => {
  expect(checksOf([{ lines: ["type: judge", ...marks] }])[0]?.isAdvisory).toBe(isAdvisory);
});

// Scenario: observation/pipeline-reading / Файл конвейера записан с ошибкой
// Scenario: workshop/pipeline / Работу выполняет программа
test.each([
  ["не YAML", "executor: {type: agent-cli\n"],
  ["файл пуст", ""],
  ["ссылка на то, чего нет", "executor: *nobody\nadvancement: auto\n"],
  ["нет исполнителя", "advancement: auto\n"],
  ["у программы нет имени", "executor: {type: program}\nadvancement: auto\n"],
  ["нет перехода", "executor: {type: agent-cli}\n"],
  ["переход назван другим словом", "executor: {type: agent-cli}\nadvancement: later\n"],
  ["verify не список", `${agent}verify: npm test\n`],
  ["у проверки нет ни вида, ни исполнителя", `${agent}verify:\n  - command: npm test\n`],
  ["у проверки командой нет команды", `${agent}verify:\n  - type: command\n`],
  ["незнакомая пометка", `${agent}verify:\n  - {type: judge, severity: maybe}\n`],
])("Файл этапа записан с ошибкой: %s", (_case, text) => {
  expect(translateStage(text)).toEqual(brokenStage);
});

// Scenario: observation/pipeline-reading / Файл конвейера записан с ошибкой
test("Нет файла второго этапа: назван он, а конвейер неизвестен целиком", () => {
  const texts = new Map([[".gnomish/stages/specify/stage.yaml", agent]]);
  expect(translateStages(["specify", "deliver"], texts)).toEqual(
    broken(".gnomish/stages/deliver/stage.yaml"),
  );
});

const config = 'schemaVersion: "1"\n';

// Scenario: observation/pipeline-reading / Файл конвейера записан с ошибкой
test.each([
  ["не YAML", "stages: [specify\n"],
  ["вместо списка строка", "stages: specify\n"],
  ["название не строка", "stages: [specify, 7]\n"],
  ["название нельзя найти в хранилище", 'stages: ["a\\nb"]\n'],
  ["в названии косая черта", "stages: [../secrets]\n"],
  ["название пустое", 'stages: [""]\n'],
  ["список пуст", "stages: []\n"],
  ["этап назван дважды", "stages: [specify, deliver, specify]\n"],
  ["файл пуст", ""],
])("Список этапов записан с ошибкой: %s", (_case, pipeline) => {
  expect(readStageNames({ config, pipeline })).toEqual(broken(".gnomish/pipeline.yaml"));
});

// Scenario: workshop/pipeline / Порядок этапов не алфавитный
test("Порядок любых этапов совпадает с порядком в файле", () => {
  const names = fc.uniqueArray(fc.stringMatching(/^[a-z][a-z0-9-]{0,20}$/), { minLength: 1 });
  fc.assert(
    fc.property(names, (order) => {
      const files = pipelineFiles(simplePipeline(order.map((name) => `s-${name}`)));
      const read = readStageNames({ config, pipeline: files.get("pipeline.yaml") });
      expect(read).toEqual(order.map((name) => `s-${name}`));
    }),
  );
});

const pipeline = "stages: [specify]\n";

// Scenario: observation/pipeline-reading / Номер формата незнаком
// Scenario: observation/pipeline-reading / Номер формата не назван
// Scenario: observation/pipeline-reading / В ветке нет конвейера
test.each([
  ["номер числом", { config: "schemaVersion: 1\n", pipeline }, ["specify"]],
  [
    "номер 2",
    { config: 'schemaVersion: "2"\n', pipeline },
    { reason: "unfamiliarFormat", version: "2" },
  ],
  [
    "номер 0",
    { config: "schemaVersion: 0\n", pipeline },
    { reason: "unfamiliarFormat", version: "0" },
  ],
  [
    "номер 1.1",
    { config: "schemaVersion: 1.1\n", pipeline },
    { reason: "unfamiliarFormat", version: "1.1" },
  ],
  [
    "номер v1",
    { config: "schemaVersion: v1\n", pipeline },
    { reason: "unfamiliarFormat", version: "v1" },
  ],
  ["номера нет", { config: "tracker: {}\n", pipeline }, { reason: "unnamedFormat" }],
  ["config.yaml пуст", { config: "", pipeline }, { reason: "unnamedFormat" }],
  ["config.yaml нет", { config: undefined, pipeline }, { reason: "unnamedFormat" }],
  ["в config.yaml не YAML", { config: "a: [", pipeline }, broken(".gnomish/config.yaml")],
  ["pipeline.yaml нет", { config, pipeline: undefined }, { reason: "noPipeline" }],
  ["нет обоих", { config: undefined, pipeline: undefined }, { reason: "noPipeline" }],
])("Формат конвейера: %s", (_case, files, expected) => {
  expect(readStageNames(files)).toEqual(expected);
});

// Scenario: observation/pipeline-reading / Настройки называют другую ветку для новых задач
test.each([
  ["файла нет", undefined, undefined],
  ["ветка не названа", "tracker: {}\n", undefined],
  ["ветка названа", "task-branch: {base: {default: develop}}\n", "develop"],
  ["название пустое", 'task-branch: {base: {default: ""}}\n', undefined],
  ["раздел пуст", "task-branch:\n", undefined],
  ["вложенный раздел пуст", "task-branch: {base: }\n", undefined],
  ["файл пуст", "", undefined],
  ["название не строка", "task-branch: {base: {default: [a]}}\n", broken(".gnomish/config.yaml")],
  ["не YAML", "task-branch: {", broken(".gnomish/config.yaml")],
])("Ветка для новых задач в настройках: %s", (_case, text, expected) => {
  expect(readNewTaskBranch(text)).toEqual(expected);
});

const configWith = (limit: string) =>
  `schemaVersion: "1"\ntracker:\n  type: github\n  wip-limit: ${limit}\n`;

// Scenario: observation/pipeline-reading / Предел назван в настройках
test.each([
  ["1", 1],
  ["4", 4],
  ["1000", 1000],
])("Предел назван в настройках: %s", (written, limit) => {
  expect(readWorkLimit(configWith(written))).toBe(limit);
});

// Scenario: observation/pipeline-reading / Предел в настройках не назван
test.each([
  ["ключа нет", 'schemaVersion: "1"\ntracker:\n  type: github\n'],
  ["раздела о трекере нет", 'schemaVersion: "1"\n'],
  ["у ключа нет значения", configWith("")],
])("Предел в настройках не назван: %s", (_case, config) => {
  expect(readWorkLimit(config)).toBe(10);
});

// Scenario: observation/pipeline-reading / Предел записан неверно
test.each(['""', '"4"', "0", "-3", "2.5", "много"])("Предел записан неверно: %s", (written) => {
  expect(readWorkLimit(configWith(written))).toEqual(broken(".gnomish/config.yaml"));
});
