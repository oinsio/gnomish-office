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

/**
 * Временный компьютер человека. Сценарии называют папки `/Users/anna` и `/Volumes`, а на деле
 * они лежат во временной папке.
 */
export function createHumanComputer() {
  const computer = createComputer([".gnomish/"]);
  const volumes = join(dirname(computer.home), "Volumes");
  const closed: string[] = [];
  const factories = new Map<string, Set<string>>();
  const descriptions = new Map<string, string[]>();

  const real = (text: string) =>
    text.replace("/Users/anna", computer.home).replace("/Volumes", volumes);

  const remember = (home: string) => descriptions.set(home, describeFolder(real(home)));

  /** Создаёт папку или файл внутри папки фабрик и запоминает, как она теперь выглядит. */
  function addPath(home: string, path: string) {
    mkdirSync(real(home), { recursive: true });
    createPaths(real(home), [path]);
    remember(home);
  }

  return {
    ...computer,
    real,
    addPath,
    /** Запоминает, как папка выглядит сейчас. Потом с этим сравнивает `isUntouched`. */
    remember,
    addFactory(project: string, { home = annaHome, instance = "default" } = {}) {
      factories.set(home, (factories.get(home) ?? new Set()).add(project));
      const snapshot = `projects/${project}/serve/${instance}/snapshot.json`;
      addPath(home, snapshot);
      writeFileSync(real(`${home}/${snapshot}`), stoppedSnapshot);
      remember(home);
    },
    removeFactory(project: string) {
      factories.get(annaHome)?.delete(project);
      rmSync(real(`${annaHome}/projects/${project}`), { recursive: true });
    },
    projects: () => [...(factories.get(annaHome) ?? [])],
    isUntouched(home: string) {
      const before = descriptions.get(home);
      if (!before) throw new Error(`Тест не запомнил папку ${home}`);
      return JSON.stringify(before) === JSON.stringify(describeFolder(real(home)));
    },
    forbidReading(path: string) {
      if (!existsSync(real(path))) mkdirSync(real(path), { recursive: true });
      chmodSync(real(path), 0o000);
      closed.push(real(path));
    },
    /** Права возвращаются на место, иначе временную папку не удалить. */
    remove() {
      for (const path of closed) if (existsSync(path)) chmodSync(path, 0o700);
      computer.remove();
    },
  };
}

export type HumanComputer = ReturnType<typeof createHumanComputer>;
