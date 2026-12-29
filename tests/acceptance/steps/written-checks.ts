import type { WrittenCheck } from "../../fixtures/pipeline-files.ts";
import { Given, type NamedStage, valuesIn } from "../scenario-test.ts";

/** Блок исполнителя с агентом. */
export const agentLines = ({ agent, model }: { agent: string; model: string }) => [
  "type: agent-cli",
  `agent: ${agent}`,
  `model: ${model}`,
];

const inQuotes = (text: string) => JSON.stringify(text);
const commandLines = (command: string) => ["type: command", `command: ${inQuotes(command)}`];

/** Проверку отдельным исполнителем фабрика называет именем исполнителя, а не видом. */
const linesOfKind = (kind: string) => {
  if (kind === "executor") return ["executor: sonarqube"];
  // Проверки командой без команды у фабрики не бывает.
  return kind === "command" ? commandLines("npm test") : [`type: ${kind}`];
};

Given("у этапа {projectStage} проверок нет", ({ projectPipelines }, named: NamedStage) =>
  projectPipelines.changeStage(named.project, named.stage, (stage) => {
    stage.checks = [];
  }),
);

Given(
  "у этапа {projectStage} по порядку стоят проверки вида {values}",
  ({ projectPipelines }, named: NamedStage, kinds: string[]) =>
    projectPipelines.changeStage(named.project, named.stage, (stage) => {
      stage.checks = kinds.map((kind) => ({ lines: linesOfKind(kind) }));
    }),
);

/** `у этапа … есть проверка …`: всё, что стоит после этих слов, говорит, какая она. */
const checkIs = (words: string | RegExp, describe: (values: string[]) => WrittenCheck) =>
  Given(words, ({ projectPipelines }, stageName: string, project: string, description: string) =>
    projectPipelines.changeStage(project, stageName, (stage) => {
      stage.checks = [...(stage.checks ?? []), describe(valuesIn(description))];
    }),
  );

checkIs(
  /^у этапа `([^`]+)` проекта `([^`]+)` есть проверка с командой (`[^`]*` и комментарием `[^`]*`)$/,
  ([command = "", comment = ""]) => ({ comment: [comment], lines: commandLines(command) }),
);

checkIs(
  /^у этапа `([^`]+)` проекта `([^`]+)` есть проверка с командой (`[^`]*` и комментарием `[^`]*`), которая только советует$/,
  ([command = "", comment = ""]) => ({
    comment: [comment],
    lines: [...commandLines(command), "severity: advisory"],
  }),
);

checkIs(
  /^у этапа `([^`]+)` проекта `([^`]+)` есть проверка с командой (`[^`]*` и комментарием в две строки `[^`]*` и `[^`]*`)$/,
  ([command = "", ...comment]) => ({ comment, lines: commandLines(command) }),
);

checkIs(
  /^у этапа `([^`]+)` проекта `([^`]+)` есть проверка без комментария с командой в две строки (`[^`]*` и `[^`]*`)$/,
  (command) => ({
    lines: ["type: command", "command: |", ...command.map((line) => `  ${line}`)],
  }),
);

checkIs(
  /^у этапа `([^`]+)` проекта `([^`]+)` есть проверка вида (`[^`]*` с комментарием `[^`]*`)$/,
  ([kind = "", comment = ""]) => ({ comment: [comment], lines: linesOfKind(kind) }),
);

checkIs(
  /^у этапа `([^`]+)` проекта `([^`]+)` есть проверка вида (`[^`]*` с именем `[^`]*`) без комментария$/,
  ([kind = "", name = ""]) => ({ lines: [`type: ${kind}`, `checkId: ${name}`] }),
);

checkIs(
  /^у этапа `([^`]+)` проекта `([^`]+)` есть проверка вида (`judge` с комментарием `[^`]*`, агентом `[^`]*`, моделью `[^`]*` и числом голосов `\d+`)$/,
  ([kind = "", comment = "", agent = "", model = "", votes = ""]) => ({
    comment: [comment],
    lines: [
      ...linesOfKind(kind),
      "executor:",
      ...agentLines({ agent, model }).map((line) => `  ${line}`),
      `votes: ${votes}`,
    ],
  }),
);

Given(
  "у этапа {projectStage} записано {value} проверок командой",
  ({ projectPipelines }, { stage, project }: NamedStage, count: string) =>
    projectPipelines.changeStage(project, stage, (written) => {
      written.checks = Array.from({ length: Number(count) }, (_, index) => ({
        lines: commandLines(`npm run check-${index + 1}`),
      }));
    }),
);

/** Команда, по концу которой видно, обрезана ли она. */
export const commandOfLength = (length: number) => `${"a".repeat(length - 3)}xyz`;

Given(
  /^у этапа `([^`]+)` проекта `([^`]+)` есть проверка без комментария с командой длиной (\d+) знак(?:а|ов)?$/,
  ({ projectPipelines }, stageName: string, project: string, length: string) =>
    projectPipelines.changeStage(project, stageName, (stage) => {
      stage.checks = [{ lines: commandLines(commandOfLength(Number(length))) }];
    }),
);

/** Первая проверка без названия, поэтому по названию второй видно, что проверки не перепутаны. */
Given(
  "в основной ветке клона фабрики {value} на этапе {value} вторая проверка названа {text}",
  ({ projectPipelines }, project: string, stageName: string, name: string) =>
    projectPipelines.changeStage(project, stageName, (stage) => {
      const first = { lines: ["type: builtin", "checkId: npm-test"] };
      stage.checks = [first, { comment: [name], lines: linesOfKind("judge") }];
    }),
);
