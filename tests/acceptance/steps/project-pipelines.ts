import type { WrittenCheck } from "../../fixtures/pipeline-files.ts";
import { Given, type NamedStage, valuesIn } from "../scenario-test.ts";

Given(
  "конвейер проекта {value} состоит из этапов {values}",
  ({ projectPipelines }, project: string, names: string[]) =>
    projectPipelines.setStages(projectPipelines.cloneOf(project), names),
);

Given(
  /^конвейер проекта `(.+)` состоит из (\d+) этапов$/,
  ({ projectPipelines }, project: string, count: string) => {
    const names = Array.from({ length: Number(count) }, (_, index) => `stage-${101 + index}`);
    projectPipelines.setStages(projectPipelines.cloneOf(project), names);
  },
);

Given(
  "в основной ветке клона {value} конвейер состоит из этапов {values}",
  ({ projectPipelines }, clone: string, names: string[]) =>
    projectPipelines.setStages(clone, names),
);

Given(
  "в ветке {value} клона {value} конвейер состоит из этапов {values}",
  ({ projectPipelines }, branch: string, clone: string, names: string[]) =>
    projectPipelines.setStages(clone, names, branch),
);

Given(
  "в конвейере проекта {value} этапов: {value}",
  ({ projectPipelines }, project: string, count: string) => {
    const names = Array.from({ length: Number(count) }, (_, index) => `stage-${101 + index}`);
    projectPipelines.setStages(projectPipelines.cloneOf(project), names);
  },
);

Given(
  "предел задач в работе проекта {value} равен {value}",
  ({ projectPipelines }, project: string, limit: string) =>
    projectPipelines.change(project, ({ pipeline }) => {
      pipeline.workLimit = limit;
    }),
);

Given(
  "в настройках проекта {value} предел задач в работе не назван",
  ({ projectPipelines }, project: string) =>
    projectPipelines.change(project, ({ pipeline }) => {
      pipeline.workLimit = undefined;
    }),
);

/** Файлы клона, в котором от конвейера есть только список этапов. */
const onlyStageList = (names: readonly string[]) => {
  const lines = names.map((name) => `  - ${name}\n`);
  return new Map([[".gnomish/pipeline.yaml", `stages:\n${lines.join("")}`]]);
};

Given(
  "в рабочей папке клона {value} в конвейер без коммита добавлен этап {value}",
  ({ computer, projectPipelines }, clone: string, added: string) => {
    const { git, branches } = projectPipelines.open(clone);
    const names = branches.get("main")?.pipeline.order ?? [];
    git.writeFiles(onlyStageList([...names, added]));
    computer.remember(clone);
  },
);

Given(
  "рабочая папка клона {value} стоит на ветке {value} с этапами {values}",
  ({ computer, projectPipelines }, clone: string, branch: string, names: string[]) => {
    const { git } = projectPipelines.open(clone);
    git.commitToLocal(branch, onlyStageList(names));
    git.standOn(branch);
    computer.remember(clone);
  },
);

Given(
  "настройки фабрики в основной ветке клона {value} называют ветку для новых задач {value}",
  ({ projectPipelines }, clone: string, named: string) =>
    projectPipelines.changeIn(clone, ({ pipeline }) => {
      pipeline.taskBranch = named;
    }),
);

Given(
  "в основной ветке клона {value} нет папки `.gnomish`",
  ({ projectPipelines }, clone: string) => projectPipelines.leaveWithoutPipeline(clone),
);

Given(
  "номер формата конвейера проекта {value} равен {value}",
  ({ projectPipelines }, project: string, version: string) =>
    projectPipelines.change(project, ({ pipeline }) => {
      pipeline.schemaVersion = version;
    }),
);

Given(
  "номер формата конвейера проекта {value} не назван",
  ({ projectPipelines }, project: string) =>
    projectPipelines.change(project, ({ pipeline }) => {
      pipeline.schemaVersion = undefined;
    }),
);

Given("клон {value} не знает основную ветку проекта", ({ computer, projectPipelines }, clone) => {
  projectPipelines.open(clone).git.forgetMainBranch();
  computer.remember(clone);
});

/** Этап, чей файл назван: `stages/implement/stage.yaml`. */
const stageIn = (path: string) => path.split("/")[1] ?? "";

Given(
  "в конвейере проекта {value} нет файла {value}",
  ({ projectPipelines }, project: string, path: string) =>
    projectPipelines.change(project, ({ pipeline }) => {
      pipeline.stages.delete(stageIn(path));
    }),
);

Given(
  "в конвейере проекта {value} файл {value} содержит неверные данные",
  ({ projectPipelines }, project: string, path: string) =>
    projectPipelines.change(project, ({ damaged }) => {
      damaged.set(path, "executor: {type: agent-cli\n");
    }),
);

Given(
  "в конвейере проекта {value} у этапа {value} не назван исполнитель",
  ({ projectPipelines }, project: string, name: string) =>
    projectPipelines.changeStage(project, name, (stage) => {
      stage.executor = undefined;
    }),
);

Given(
  "в конвейере проекта {value} этап {value} назван дважды",
  ({ projectPipelines }, project: string, name: string) =>
    projectPipelines.change(project, ({ pipeline }) => {
      pipeline.order.push(name);
    }),
);

Given("в конвейере проекта {value} список этапов пуст", ({ projectPipelines }, project: string) =>
  projectPipelines.change(project, ({ pipeline }) => {
    pipeline.order = [];
  }),
);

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

Given(
  "у этапа {value} проекта {value} назначен арбитр",
  ({ projectPipelines }, name: string, project: string) =>
    projectPipelines.changeStage(project, name, (stage) => {
      stage.hasDecisions = true;
    }),
);

Given(
  "у этапа {value} проекта {value} переход к следующему этапу ручной",
  ({ projectPipelines }, name: string, project: string) =>
    projectPipelines.changeStage(project, name, (stage) => {
      stage.advancement = "manual";
    }),
);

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
