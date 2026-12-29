import { Given } from "../scenario-test.ts";

/** Названия `stage-101`, `stage-102` и так далее. */
const manyStages = (count: number) =>
  Array.from({ length: count }, (_, index) => `stage-${101 + index}`);

Given(
  "конвейер проекта {value} состоит из этапов {values}",
  ({ projectPipelines }, project: string, names: string[]) =>
    projectPipelines.setStages(projectPipelines.cloneOf(project), names),
);

Given(
  /^конвейер проекта `(.+)` состоит из (\d+) этапов$/,
  ({ projectPipelines }, project: string, count: string) =>
    projectPipelines.setStages(projectPipelines.cloneOf(project), manyStages(Number(count))),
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
  ({ projectPipelines }, project: string, count: string) =>
    projectPipelines.setStages(projectPipelines.cloneOf(project), manyStages(Number(count))),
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
