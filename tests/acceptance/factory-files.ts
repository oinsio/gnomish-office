import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  type BoardRow,
  boardAnswer,
  type FakeExecutable,
  placeExecutable,
} from "../fixtures/fake-executable.ts";
import { annaHome, type HumanComputer } from "./human-computer.ts";

/** Обычное место исполняемого файла в клоне. */
export const usualExecutableIn = (clone: string) => join(clone, ".gnomish/factory/gnomish");

/** Проект глазами сценария: клоны, исполняемые файлы и то, что лежит в трекере. */
type Project = {
  clones: string[];
  /** Клон появился сам вместе с фабрикой. Когда сценарий назовёт свой, этого не станет. */
  hasUsualClone: boolean;
  executables: Map<string, FakeExecutable>;
  awaiting: BoardRow[];
  working: string[];
  ready: string[];
};

const emptyProject = (): Project => ({
  clones: [],
  hasUsualClone: false,
  executables: new Map(),
  awaiting: [],
  working: [],
  ready: [],
});

const trackerAnswer = ({ awaiting, working, ready }: Project) =>
  boardAnswer(awaiting, working, ready);

/** Клоны, исполняемые файлы и трекеры проектов на временном компьютере. */
export function createFactoryFiles(computer: HumanComputer) {
  const projects = new Map<string, Project>();

  function project(name: string): Project {
    const known = projects.get(name) ?? emptyProject();
    projects.set(name, known);
    return known;
  }

  /** Все исполняемые файлы проекта читают один трекер. */
  function updateTracker(name: string, change: (known: Project) => void) {
    const known = project(name);
    change(known);
    for (const executable of known.executables.values()) {
      executable.answerWith(trackerAnswer(known));
    }
  }

  function registerClones(name: string, clones: string[]) {
    Object.assign(project(name), { clones, hasUsualClone: false });
    const lines = clones.map((clone, index) => `  'clone-${index}': '${computer.real(clone)}'\n`);
    for (const clone of clones) mkdirSync(computer.real(clone), { recursive: true });
    const file = computer.real(`${annaHome}/projects/${name}/project.yaml`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `clones:\n${lines.join("")}`);
    computer.remember(annaHome);
  }

  /** У обычного проекта один клон. */
  function registerUsualClone(name: string) {
    registerClones(name, [`/Users/anna/code/${name}`]);
    project(name).hasUsualClone = true;
  }

  /** Клоны, которые назвал сценарий. */
  function namedClones(name: string): string[] {
    const { clones, hasUsualClone } = project(name);
    return hasUsualClone ? [] : clones;
  }

  function putExecutable(name: string, path: string): FakeExecutable {
    const executable = placeExecutable(computer.real(path));
    const known = project(name);
    known.executables.set(path, executable);
    executable.answerWith(trackerAnswer(known));
    return executable;
  }

  /** Исполняемый файл на обычном месте. Если клона у проекта ещё нет, он появляется. */
  function usual(name: string): FakeExecutable {
    if (project(name).clones.length === 0) registerUsualClone(name);
    const [clone = ""] = project(name).clones;
    const path = usualExecutableIn(clone);
    return project(name).executables.get(path) ?? putExecutable(name, path);
  }

  function stopRuns() {
    for (const { executables } of projects.values()) {
      for (const executable of executables.values()) executable.stopRuns();
    }
  }

  return {
    project,
    allClones: () => [...projects.values()].flatMap(({ clones }) => clones),
    updateTracker,
    registerClones,
    registerUsualClone,
    namedClones,
    putExecutable,
    usual,
    stopRuns,
  };
}

export type FactoryFiles = ReturnType<typeof createFactoryFiles>;
