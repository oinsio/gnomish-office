import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { commitChecks } from "./run-checks.ts";

// Scenario: tooling/requirement-links / Попытка сделать коммит с ошибкой
test("Попытка сделать коммит с ошибкой: проверка связей входит в первую группу", () => {
  expect(commitChecks[0]?.map(({ command }) => command)).toContain("npm run check:links");
});

// Scenario: tooling/requirement-links / Попытка сделать коммит с ошибкой
test("Попытка сделать коммит с ошибкой: Git запускает проверки перед коммитом", () => {
  expect(readFileSync(".githooks/pre-commit", "utf8")).toContain("npm run --silent check:commit");
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  expect(scripts["check:links"]).toBe("node tools/requirement-links/check-links.ts");
});
