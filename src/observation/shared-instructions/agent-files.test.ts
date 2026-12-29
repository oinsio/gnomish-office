import { expect, test } from "vitest";
import { groupByAgent, isRule, knownAgents, searchedPlaces } from "./agent-files.ts";

// Scenario: observation/shared-instructions / Файлы двух агентов
test("Файлы двух агентов разложены по агентам и стоят по порядку путей", () => {
  const found = ["AGENTS.md", "CLAUDE.md", ".claude/rules/ui/states.md", ".claude/rules/tdd.md"];
  expect(groupByAgent(found)).toEqual([
    {
      agent: "claude",
      paths: [".claude/rules/tdd.md", ".claude/rules/ui/states.md", "CLAUDE.md"],
    },
    { agent: "codex", paths: ["AGENTS.md"] },
  ]);
});

// Scenario: observation/shared-instructions / Файлы двух агентов
test.each([
  ["есть и `CLAUDE.md`, и `.claude/CLAUDE.md`", [".claude/CLAUDE.md", "CLAUDE.md"]],
  ["правило лежит в папке третьего уровня", [".claude/rules/a/b/c.md"]],
])("Общие инструкции агента claude: %s", (_case, paths) => {
  expect(groupByAgent(paths)).toEqual([{ agent: "claude", paths }]);
});

// Scenario: observation/shared-instructions / Файлы двух агентов
test("Правил 51: все входят и стоят по порядку путей", () => {
  const paths = Array.from({ length: 51 }, (_, place) => `.claude/rules/rule-${place + 10}.md`);
  expect(groupByAgent([...paths].reverse())).toEqual([{ agent: "claude", paths }]);
});

// Scenario: observation/shared-instructions / Похожие файлы в других местах
test.each([
  "packages/client/CLAUDE.md",
  "docs/AGENTS.md",
  ".claude/rules/notes.txt",
  ".claude/commands/review.md",
  "claude.md",
  "CLAUDE.md/notes.md",
  "AGENTS.md/notes.md",
  ".claude/rules.md",
  ".claude/rules/TDD.MD",
  ".claude/rules/notes.md.bak",
  "docs/.claude/rules/tdd.md",
])("Файл %s общей инструкцией не считается", (path) => {
  expect(groupByAgent([path])).toEqual([]);
});

// Scenario: observation/shared-instructions / Похожие файлы в других местах
test("Файлов нет: групп нет", () => {
  expect(groupByAgent([])).toEqual([]);
});

// Scenario: observation/shared-instructions / Правило с перечнем файлов и без него
test.each([
  [".claude/rules/tdd.md", true],
  [".claude/rules/ui/states.md", true],
  ["CLAUDE.md", false],
  [".claude/CLAUDE.md", false],
  ["AGENTS.md", false],
])("Правилом считается только файл из папки правил: %s", (path, expected) => {
  expect(isRule(path)).toBe(expected);
});

test("Приложение знает файлы агентов claude и codex и ищет их только в названных местах", () => {
  expect(knownAgents).toEqual(["claude", "codex"]);
  expect(searchedPlaces).toEqual(["CLAUDE.md", ".claude/CLAUDE.md", ".claude/rules/", "AGENTS.md"]);
});
