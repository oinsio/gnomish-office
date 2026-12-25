import { createChangeQueue } from "../application-file/change-queue.ts";
import {
  type ExecutableChange,
  ExecutableOutcome,
  ExecutablePresence,
  ExecutableRefusal,
  type Factory,
  type FactoryExecutable,
} from "../contract.ts";
import { projectFile } from "../folder-reading/factory-home-layout.ts";
import { rememberReading } from "../folder-reading/limited-reading.ts";
import { checkExecutable } from "./executable-file.ts";
import { createExecutablesFile } from "./executables-file.ts";
import {
  choiceOf,
  chooseClone,
  choosePath,
  type ExecutableChoice,
  findExecutable,
  pickClone,
} from "./factory-executable.ts";
import { readProjectClones } from "./project-clones.ts";

export type ExecutablesSettings = { homeFolder: string; executablesFile: string };

type Choices = readonly ExecutableChoice[];

/** Что выбрал человек и путь к файлу с его выбором, если этот файл испорчен. */
export type ChoicesReading = { choices: Choices; brokenFile: string | null };

/** Читает и меняет клоны и пути к исполняемым файлам фабрик. */
export function createExecutables({ homeFolder, executablesFile }: ExecutablesSettings) {
  const file = createExecutablesFile(executablesFile);
  const readClones = rememberReading(readProjectClones, []);
  const readPresence = rememberReading(checkExecutable, ExecutablePresence.missing);
  const inTurn = createChangeQueue();

  const clonesOf = ({ home, project }: Factory) => readClones(projectFile(home, project));

  async function readChoices(): Promise<ChoicesReading> {
    const choices = await file.read();
    return { choices: choices ?? [], brokenFile: choices ? null : executablesFile };
  }

  /** Клон фабрики, путь к её исполняемому файлу и то, что по этому пути лежит. */
  async function describe(factory: Factory, choices: Choices): Promise<FactoryExecutable> {
    const chosen = choiceOf(choices, factory);
    const clones = await clonesOf(factory);
    const clone = pickClone(clones, chosen.clone);
    const path = findExecutable({ clone, path: chosen.path }, homeFolder);
    const location = path === undefined ? null : { path, presence: await readPresence(path) };
    return { clones, clone, path: chosen.path, location };
  }

  // Requirement: observation/factory-executable / Клон и исполняемый файл сохраняются
  async function change(decide: (choices: Choices) => Choices): Promise<ExecutableChange> {
    const { choices, brokenFile } = await readChoices();
    if (brokenFile) return { outcome: ExecutableOutcome.fileBroken, file: brokenFile };
    try {
      await file.write(decide(choices));
      return { outcome: ExecutableOutcome.changed };
    } catch {
      // Причин много: нет прав, кончилось место, диск отключён. Человеку важно, какой файл не записан.
      return { outcome: ExecutableOutcome.notSaved, file: executablesFile };
    }
  }

  // Requirement: observation/factory-executable / Выбор клона
  /** Чужой клон, то есть клон не из проекта фабрики, выбрать нельзя. */
  async function chooseOwnClone(factory: Factory, clone: string): Promise<ExecutableChange> {
    if (!(await clonesOf(factory)).includes(clone)) {
      return { outcome: ExecutableOutcome.refused, reason: ExecutableRefusal.foreignClone };
    }
    return inTurn(() => change((choices) => chooseClone(choices, factory, clone)));
  }

  return {
    readChoices,
    describe,
    chooseClone: chooseOwnClone,
    choosePath: (factory: Factory, typed: string) =>
      inTurn(() => change((choices) => choosePath(choices, factory, typed))),
  };
}

export type Executables = ReturnType<typeof createExecutables>;
