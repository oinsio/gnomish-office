import { readFileSync } from "node:fs";
import { defineParameterType } from "playwright-bdd";
import { Given, type NamedStage } from "../scenario-test.ts";
import { agentLines } from "./written-checks.ts";

type AgentAndModel = { agent: string; model: string };

/** Например: агентом `claude` и моделью `sonnet`. */
defineParameterType({
  name: "agentAndModel",
  regexp: /агентом `([^`]*)`(?:,| и) моделью `([^`]*)`/,
  transformer: (agent: string, model: string): AgentAndModel => ({ agent, model }),
});

Given(
  "у этапа {value} проекта {value} исполнитель {value}",
  ({ projectPipelines }, name: string, project: string, type: string) =>
    projectPipelines.changeStage(project, name, (stage) => {
      stage.executor = { type };
    }),
);

Given(
  "у этапа {projectStage} исполнитель {value} с именем {value}",
  ({ projectPipelines }, { stage, project }: NamedStage, type: string, name: string) =>
    projectPipelines.changeStage(project, stage, (written) => {
      written.executor = { type, name };
    }),
);

/** `type: agent-cli, agent: claude` */
const readEntries = (written: string) =>
  Object.fromEntries(written.split(", ").map((entry) => entry.split(": ", 2)));

Given(
  "у этапа {projectStage} исполнитель записан как {value}",
  ({ projectPipelines }, { stage, project }: NamedStage, written: string) =>
    projectPipelines.changeStage(project, stage, (changed) => {
      changed.executor = readEntries(written);
    }),
);

Given(
  "у этапа {projectStage} исполнитель {value} с {agentAndModel}",
  ({ projectPipelines }, { stage, project }: NamedStage, type: string, named: AgentAndModel) =>
    projectPipelines.changeStage(project, stage, (written) => {
      written.executor = { type, ...named };
    }),
);

Given(
  "в файле этапа {projectStage} записано {value} в блоке исполнителя",
  ({ projectPipelines }, { stage, project }: NamedStage, entry: string) =>
    projectPipelines.changeStage(project, stage, (written) => {
      written.executor = { ...written.executor, ...readEntries(entry) };
    }),
);

Given(
  "файл этапа {projectStage} взят из {value}",
  ({ projectPipelines }, { stage, project }: NamedStage, file: string) =>
    projectPipelines.changeStage(project, stage, (written) => {
      written.source = readFileSync(file, "utf8");
    }),
);

Given(
  "у этапа {projectStage} цель {value}",
  ({ projectPipelines }, { stage, project }: NamedStage, purpose: string) =>
    projectPipelines.changeStage(project, stage, (written) => {
      written.purpose = purpose;
    }),
);

Given(
  "у этапа {projectStage} предел попыток {value}",
  ({ projectPipelines }, { stage, project }: NamedStage, limit: string) =>
    projectPipelines.changeStage(project, stage, (written) => {
      written.attemptLimit = limit;
    }),
);

Given(
  "у этапа {projectStage} назначен арбитр с {agentAndModel} и пределом решений {value}",
  ({ projectPipelines }, { stage, project }: NamedStage, named: AgentAndModel, limit: string) =>
    projectPipelines.changeStage(project, stage, (written) => {
      written.decisions = [
        "executor:",
        ...agentLines(named).map((line) => `  ${line}`),
        "rulesFile: rules.md",
        `maxDecisions: ${limit}`,
      ];
    }),
);

Given(
  "у этапа {value} проекта {value} назначен арбитр",
  ({ projectPipelines }, name: string, project: string) =>
    projectPipelines.changeStage(project, name, (stage) => {
      stage.decisions = ["rulesFile: rules.md"];
    }),
);

Given(
  "у этапа {value} проекта {value} переход к следующему этапу ручной",
  ({ projectPipelines }, name: string, project: string) =>
    projectPipelines.changeStage(project, name, (stage) => {
      stage.advancement = "manual";
    }),
);
