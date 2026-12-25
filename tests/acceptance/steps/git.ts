import { expect } from "@playwright/test";
import type { HumanComputer } from "../human-computer.ts";
import { Given, Then } from "../scenario-test.ts";

/** Команды, которые только читают хранилище на диске. */
const readingCommands = ["symbolic-ref", "rev-parse", "log", "cat-file"];
const networkCommands = ["fetch", "pull", "push", "clone", "ls-remote", "remote", "submodule"];

Given(
  "Git в клоне {value} завершается с ошибкой {value}",
  ({ computer, projectPipelines }, clone: string, message: string) => {
    projectPipelines.open(clone);
    computer.git.failIn(computer.real(clone), message);
  },
);

Given(
  "Git в клоне фабрики {value} отвечает через {seconds}",
  ({ computer, projectPipelines }, project: string, delayMs: number) =>
    computer.git.answerAfter(computer.real(projectPipelines.cloneOf(project)), delayMs / 1000),
);

Given(
  "на компьютере нет программы `git`",
  ({ application, computer, factoryFiles, projectPipelines }) => {
    // Хранилища в клонах есть. Иначе сценарий проверил бы, что нет хранилища, а не программы.
    for (const clone of factoryFiles.allClones()) projectPipelines.open(clone);
    application.environment.PATH = computer.pathWithoutGit;
  },
);

const runsOf = (computer: HumanComputer, clone: string) =>
  computer.git.runsIn(computer.real(clone));

Then(
  "Git в клоне фабрики {value} не получал слово {value}",
  ({ computer, projectPipelines }, project: string, word: string) => {
    const runs = runsOf(computer, projectPipelines.cloneOf(project));
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.filter(({ words }) => words.join(" ").includes(word))).toEqual([]);
  },
);

Then(
  "Git в клоне фабрики {value} запускался только с командами, которые читают хранилище",
  async ({ computer, pipelineFacts, projectPipelines }, project: string) => {
    await pipelineFacts.waitUntilRead(project);
    const runs = runsOf(computer, projectPipelines.cloneOf(project));
    expect(runs.length).toBeGreaterThan(0);
    const commands = runs.map(({ words }) => words[0]);
    expect(commands.filter((command = "") => !readingCommands.includes(command))).toEqual([]);
  },
);

Then(
  "Git в клоне фабрики {value} не обращался к сети",
  ({ computer, projectPipelines }, project: string) => {
    const runs = runsOf(computer, projectPipelines.cloneOf(project));
    expect(runs.length).toBeGreaterThan(0);
    const words = runs.flatMap((run) => run.words);
    expect(words.filter((word) => networkCommands.includes(word))).toEqual([]);
  },
);

Then(
  "состав, содержимое и время изменения файлов и папок в клоне {value} прежние",
  ({ computer }, clone: string) => {
    expect(runsOf(computer, clone).length).toBeGreaterThan(0);
    expect(computer.isUntouched(clone)).toBe(true);
  },
);
