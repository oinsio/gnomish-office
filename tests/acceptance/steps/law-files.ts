import { readFileSync } from "node:fs";
import { defineParameterType } from "playwright-bdd";
import type { HumanComputer } from "../human-computer.ts";
import { textWithoutCommit } from "../law-facts.ts";
import type { ProjectPipelines } from "../project-pipelines.ts";
import { Given, type NamedStage, valuesIn, When } from "../scenario-test.ts";

/** Называет инструкцию работника этапа. Без текста файла в коммите не будет. */
const setInstructions = (
  pipelines: ProjectPipelines,
  { stage, project }: NamedStage,
  file: string,
  text?: string,
) =>
  pipelines.changeStage(project, stage, (written, { others }) => {
    written.instructions = file;
    if (text !== undefined) others.set(`.gnomish/${file}`, text);
  });

/** Текст такой длины, у которого виден конец. Слова в нём короткие, как в обычной инструкции. */
const textOfLength = (length: number) => `${"Тест ".repeat(length / 5).slice(0, length - 1)}Я`;
/** Знак рисунка PNG и нулевой байт, которого в тексте не бывает. */
const picture = "PNG\r\n\u001a\n\0\0\0\rIHDR";

type NamedLawFile = { file: string; text: string };

/** Например: файле `stages/implement/acceptance.md` с текстом `Каждое требование покрыто тестом`. */
defineParameterType({
  name: "lawFile",
  regexp: /файле `([^`]*)` с текстом `([^`]*)`/,
  transformer: (file: string, text: string): NamedLawFile => ({ file, text }),
});

Given(
  "инструкция работника этапа {projectStage} записана в {lawFile}",
  ({ projectPipelines }, named: NamedStage, { file, text }: NamedLawFile) =>
    setInstructions(projectPipelines, named, file, text),
);

Given(
  "инструкция работника этапа {projectStage} записана в файле {value} с текстом из файла {value}",
  ({ projectPipelines }, named: NamedStage, file: string, source: string) =>
    setInstructions(projectPipelines, named, file, readFileSync(source, "utf8")),
);

Given(
  "инструкция работника этапа {projectStage} записана в файле {value}, которого нет в коммите",
  ({ projectPipelines }, named: NamedStage, file: string) =>
    setInstructions(projectPipelines, named, file),
);

Given(
  "инструкция работника этапа {projectStage} записана в файле {value}",
  ({ projectPipelines }, named: NamedStage, file: string) =>
    setInstructions(projectPipelines, named, file),
);

Given(
  "инструкция работника этапа {projectStage} записана в файле {value} с содержимым картинки",
  ({ projectPipelines }, named: NamedStage, file: string) =>
    setInstructions(projectPipelines, named, file, picture),
);

Given(
  "инструкция работника этапа {projectStage} записана в файле {value} размером {value} байт",
  ({ projectPipelines }, named: NamedStage, file: string, size: string) =>
    setInstructions(projectPipelines, named, file, "a".repeat(Number(size))),
);

Given(
  "инструкция работника этапа {projectStage} записана в файле {value} длиной {value} знаков",
  ({ projectPipelines }, named: NamedStage, file: string, length: string) =>
    setInstructions(projectPipelines, named, file, textOfLength(Number(length))),
);

Given(
  "файл этапа {projectStage} не называет инструкцию работника",
  ({ projectPipelines }, { stage, project }: NamedStage) =>
    projectPipelines.changeStage(project, stage, (written) => {
      delete written.instructions;
    }),
);

/** `у этапа … есть проверка вида …`: всё, что стоит после этих слов, говорит, какая она. */
Given(
  /^у этапа `([^`]+)` проекта `([^`]+)` есть проверка вида (`judge` с комментарием `[^`]*` и критериями в файле `[^`]*` с текстом `[^`]*`)$/,
  ({ projectPipelines }, stage: string, project: string, description: string) => {
    const [kind = "", comment = "", file = "", text = ""] = valuesIn(description);
    projectPipelines.changeStage(project, stage, (written, { others }) => {
      const lines = [`type: ${kind}`, `criteriaFile: ${file}`];
      written.checks = [...(written.checks ?? []), { comment: [comment], lines }];
      others.set(`.gnomish/${file}`, text);
    });
  },
);

Given(
  "критерии оценки {value} этапа {projectStage} записаны в {lawFile}",
  (
    { projectPipelines },
    comment: string,
    { stage, project }: NamedStage,
    { file, text }: NamedLawFile,
  ) =>
    projectPipelines.changeStage(project, stage, (written, { others }) => {
      const check = written.checks?.find((candidate) => candidate.comment?.[0] === comment);
      if (!check) throw new Error(`На этапе ${stage} нет проверки «${comment}»`);
      check.lines.push(`criteriaFile: ${file}`);
      others.set(`.gnomish/${file}`, text);
    }),
);

Given(
  "у этапа {projectStage} назначен арбитр с правилами в {lawFile}",
  ({ projectPipelines }, { stage, project }: NamedStage, { file, text }: NamedLawFile) =>
    projectPipelines.changeStage(project, stage, (written, { others }) => {
      written.decisions = [`rulesFile: ${file}`];
      others.set(`.gnomish/${file}`, text);
    }),
);

/** Кладёт файл в коммит закона. Путь считается от корня проекта. */
const addFile = (pipelines: ProjectPipelines, project: string, { file, text }: NamedLawFile) =>
  pipelines.change(project, ({ others }) => others.set(file, text));

Given(
  "в коммите закона проекта {value} есть файл {value} с текстом {value}",
  ({ projectPipelines }, project: string, file: string, text: string) =>
    addFile(projectPipelines, project, { file, text }),
);

Given(
  "в коммите закона проекта {value} есть файл {value} с текстом из файла {value}",
  ({ projectPipelines }, project: string, file: string, source: string) =>
    addFile(projectPipelines, project, { file, text: readFileSync(source, "utf8") }),
);

Given(
  "в коммите закона проекта {value} есть файл {value} размером {value} байт",
  ({ projectPipelines }, project: string, file: string, size: string) =>
    addFile(projectPipelines, project, { file, text: "a".repeat(Number(size)) }),
);

Given(
  "в коммите закона проекта {value} в папке {value} лежит {value} правил",
  ({ projectPipelines }, project: string, folder: string, count: string) =>
    projectPipelines.change(project, ({ others }) => {
      for (let place = 1; place <= Number(count); place += 1) {
        others.set(`${folder}/rule-${place}.md`, `Правило ${place}`);
      }
    }),
);

/** Правит файл в рабочей папке клона, но коммита не делает. */
function writeWithoutCommit(
  { computer, projectPipelines }: { computer: HumanComputer; projectPipelines: ProjectPipelines },
  clone: string,
  { file, text }: NamedLawFile,
) {
  projectPipelines.open(clone).git.writeFiles(new Map([[file, text]]));
  computer.remember(clone);
}

Given(
  "в рабочей папке клона {value} файл {value} заменён текстом {value}",
  ({ computer, projectPipelines }, clone: string, file: string, text: string) =>
    writeWithoutCommit({ computer, projectPipelines }, clone, { file, text }),
);

Given(
  "в рабочей папке клона {value} есть файл {value}, которого нет в коммите",
  ({ computer, projectPipelines }, clone: string, file: string) =>
    writeWithoutCommit({ computer, projectPipelines }, clone, { file, text: textWithoutCommit }),
);

/** Записывает в ветку для новых задач коммит, в котором у этапа другая цель. */
const commitPurpose = (
  pipelines: ProjectPipelines,
  clone: string,
  stage: string,
  purpose: string,
) =>
  pipelines.changeIn(clone, ({ pipeline }) => {
    const written = pipeline.stages.get(stage);
    if (!written) throw new Error(`В клоне ${clone} нет этапа ${stage}`);
    written.purpose = purpose;
  });

When(
  "в ветке для новых задач клона {value} появляется коммит, где цель этапа {value} равна {value}",
  ({ projectPipelines }, clone: string, stage: string, purpose: string) =>
    commitPurpose(projectPipelines, clone, stage, purpose),
);

Given(
  "в ветке для новых задач клона {value} появился коммит, где цель этапа {value} равна {value}",
  ({ projectPipelines }, clone: string, stage: string, purpose: string) =>
    commitPurpose(projectPipelines, clone, stage, purpose),
);

When(
  "в ветке для новых задач клона {value} появляется коммит, где конвейер состоит из этапов {values}",
  ({ projectPipelines }, clone: string, names: string[]) =>
    projectPipelines.setStages(clone, names),
);
