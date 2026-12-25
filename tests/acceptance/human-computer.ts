import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { createComputer } from "../fixtures/office-process.ts";
import { createPaths } from "../fixtures/temporary-folder.ts";

export const annaHome = "/Users/anna/.gnomish";

/** Запись фабрики, которую давно остановили и которая не ведёт задач. */
const stoppedSnapshot = JSON.stringify({
  version: 1,
  writtenAt: "2026-01-15T12:00:00Z",
  intervalSeconds: 30,
  lifecycle: { state: "stopped", reason: "signal" },
  slots: { capacity: 1, entries: [] },
});

/** Опись папки: каждый путь с временем изменения и содержимым. */
function describeFolder(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .sort()
    .map((name) => {
      const path = join(folder, name);
      const entry = lstatSync(path);
      return `${name} ${entry.mtimeMs} ${entry.isFile() ? readFileSync(path, "utf8") : ""}`;
    });
}

/** Помнит, как выглядели папки, чтобы заметить, что их кто-то изменил. */
function createFolderMemory(real: (path: string) => string) {
  const descriptions = new Map<string, string[]>();

  /** Запоминает, как папка выглядит сейчас. Потом с этим сравнивает `isUntouched`. */
  function remember(home: string) {
    descriptions.set(home, describeFolder(real(home)));
  }

  function isUntouched(home: string) {
    const before = descriptions.get(home);
    if (!before) throw new Error(`Тест не запомнил папку ${home}`);
    return JSON.stringify(before) === JSON.stringify(describeFolder(real(home)));
  }

  return { remember, isUntouched };
}

/**
 * Временный компьютер человека. Сценарии называют папки `/Users/anna` и `/Volumes`, а на деле
 * они лежат во временной папке.
 */
export function createHumanComputer() {
  const computer = createComputer([".gnomish/"]);
  const volumes = join(dirname(computer.home), "Volumes");
  const closed: string[] = [];
  const factories = new Map<string, Set<string>>();

  const real = (text: string) =>
    text.replace("/Users/anna", computer.home).replace("/Volumes", volumes);

  const { remember, isUntouched } = createFolderMemory(real);

  /** Создаёт папку или файл внутри папки фабрик и запоминает, как она теперь выглядит. */
  function addPath(home: string, path: string) {
    mkdirSync(real(home), { recursive: true });
    createPaths(real(home), [path]);
    remember(home);
  }

  function addFactory(project: string, { home = annaHome, instance = "default" } = {}) {
    factories.set(home, (factories.get(home) ?? new Set()).add(project));
    const snapshot = `projects/${project}/serve/${instance}/snapshot.json`;
    addPath(home, snapshot);
    writeFileSync(real(`${home}/${snapshot}`), stoppedSnapshot);
    remember(home);
  }

  function removeFactory(project: string) {
    factories.get(annaHome)?.delete(project);
    rmSync(real(`${annaHome}/projects/${project}`), { recursive: true });
  }

  /** Проекты, у которых есть фабрика в обычной папке фабрик. */
  const projects = () => [...(factories.get(annaHome) ?? [])];

  function forbidReading(path: string) {
    const folder = real(path);
    if (!existsSync(folder)) mkdirSync(folder, { recursive: true });
    chmodSync(folder, 0o000);
    closed.push(folder);
  }

  /** Права возвращаются на место, иначе временную папку не удалить. */
  function remove() {
    for (const path of closed) if (existsSync(path)) chmodSync(path, 0o700);
    computer.remove();
  }

  return {
    ...computer,
    real,
    addPath,
    remember,
    isUntouched,
    addFactory,
    removeFactory,
    projects,
    forbidReading,
    remove,
  };
}

export type HumanComputer = ReturnType<typeof createHumanComputer>;
