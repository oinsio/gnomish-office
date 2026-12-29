import { expect, test } from "vitest";
import { plainArbiter, plainCheck, plainStage } from "../../tests/fixtures/plain-stage.ts";
import { listAgentNames } from "./agent-names.ts";
import type { StageExecutor } from "./pipeline.ts";

const agent = (name: string | null): StageExecutor => ({ kind: "agent", name, model: null });
const judgedBy = (executor: StageExecutor | null) =>
  plainCheck({ kind: "judgement", judgement: { executor, votes: null, criteriaPath: null } });

// Scenario: ui/stage-window / Агент, которого приложение не знает
test("Агенты названы у работника, у судьи и у арбитра: каждый назван один раз, по возрастанию имён", () => {
  const pipeline = {
    stages: [
      plainStage("specify", { executor: agent("gemini") }),
      plainStage("implement", {
        executor: agent("claude"),
        checks: [judgedBy(agent("codex")), judgedBy(agent("claude")), judgedBy(null)],
        arbiter: plainArbiter({ executor: agent("aider") }),
      }),
    ],
  };
  expect(listAgentNames(pipeline)).toEqual(["aider", "claude", "codex", "gemini"]);
});

// Scenario: ui/stage-window / Агент, которого приложение не знает
test.each([
  ["агент без имени", agent(null)],
  ["команда", { kind: "command" } as const],
  ["программа", { kind: "program", name: "make" } as const],
  ["исполнитель незнакомого вида", { kind: "unknown", word: "robot" } as const],
])("Имени агента конвейер не называет: %s", (_case, executor) => {
  const pipeline = { stages: [plainStage("specify", { executor, checks: [plainCheck()] })] };
  expect(listAgentNames(pipeline)).toEqual([]);
});

test("Этапов нет: агентов нет", () => {
  expect(listAgentNames({ stages: [] })).toEqual([]);
});
