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
  "Git в клоне фабрики {value} завершается с ошибкой {value}",
  async ({ computer, pipelineFacts, projectPipelines }, project: string, message: string) => {
    // Без этапов в цех не войти, поэтому приложение узнаёт их до того, как Git перестал работать.
    await pipelineFacts.known(project);
    computer.git.failIn(computer.real(projectPipelines.cloneOf(project)), message);
  },
);

Given(
  "Git в клоне {value} не отвечает",
  ({ $testInfo, computer, projectPipelines }, clone: string) => {
    projectPipelines.open(clone);
    computer.git.beSilentIn(computer.real(clone));
    // Приложение ждёт Git 30 секунд, поэтому обычного срока сценарию не хватит.
    $testInfo.setTimeout(90_000);
  },
);

Given(
  "Git в клоне фабрики {value} не отвечает",
  async ({ computer, pipelineFacts, projectPipelines }, project: string) => {
    // Без этапов в цех не войти, поэтому приложение узнаёт их до того, как Git замолчал.
    await pipelineFacts.known(project);
    computer.git.beSilentIn(computer.real(projectPipelines.cloneOf(project)));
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

type GitRun = ReturnType<HumanComputer["git"]["runsIn"]>[number];

const runsOf = (computer: HumanComputer, clone: string) =>
  computer.git.runsIn(computer.real(clone));

/** Слово могло прийти в команде или на вход. */
const hasReceived = ({ words, input }: GitRun, word: string) =>
  [...words, input].join(" ").includes(word);

Then(
  "Git в клоне фабрики {value} не получал слово {value}",
  ({ computer, projectPipelines }, project: string, word: string) => {
    const runs = runsOf(computer, projectPipelines.cloneOf(project));
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.filter((run) => hasReceived(run, word))).toEqual([]);
  },
);

Then(
  "за последние {seconds} Git в клоне фабрики {value} не получал слово {value}",
  ({ computer, projectPipelines }, periodMs: number, project: string, word: string) => {
    const runs = runsOf(computer, projectPipelines.cloneOf(project)).filter((run) =>
      hasReceived(run, word),
    );
    // Раньше это слово Git получал, иначе проверка прошла бы и без слежения.
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.filter(({ startedMs }) => startedMs > Date.now() - periodMs)).toEqual([]);
  },
);

Then("Git в клоне {value} остановлен", async ({ computer }, clone: string) => {
  const runs = runsOf(computer, clone);
  expect(runs.length).toBeGreaterThan(0);
  // Новая сверка могла уже начаться, а первый запуск должен был кончиться.
  await expect.poll(() => runs[0]?.isAlive()).toBe(false);
});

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
