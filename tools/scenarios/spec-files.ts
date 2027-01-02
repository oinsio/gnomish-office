import { existsSync, globSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { scenarioNames } from "./feature-text.ts";
import { findReplaced } from "./replaced-requirements.ts";
import {
  chooseWaiting,
  exceptionsFile,
  fullName,
  readExceptions,
  type Scenario,
} from "./scenario-selection.ts";

export const changesFolder = "openspec/changes";

/** Готовые спецификации или одно изменение. */
export type Source = { name: string; folder: string; tasks?: string | undefined };
export type Spec = { source: Source; capability: string; text: string };

const readySpecs: Source = { name: "specs", folder: "openspec/specs" };

const readIfExists = (path: string) => (existsSync(path) ? readFileSync(path, "utf8") : undefined);

/**
 * Готовые спецификации и изменения по алфавиту. Части сценариев считают на разных серверах, поэтому
 * порядок не должен зависеть от того, как файлы перечислил диск.
 */
export function findSources(): Source[] {
  const changes = globSync(`${changesFolder}/*/specs`, {
    exclude: [`${changesFolder}/archive`],
  }).sort();
  return [
    readySpecs,
    ...changes.map((folder) => {
      const change = dirname(folder);
      return { name: basename(change), folder, tasks: readIfExists(join(change, "tasks.md")) };
    }),
  ];
}

/** Спецификации по алфавиту. Почему порядок важен, сказано у `findSources`. */
export const readSpecs = (source: Source): Spec[] =>
  globSync("**/spec.md", { cwd: source.folder })
    .sort()
    .map((file) => ({
      source,
      capability: dirname(file),
      text: readFileSync(join(source.folder, file), "utf8"),
    }));

/** Сценарии изменения, которые ждут своей задачи. */
const findWaiting = ({ source, text }: Spec): string[] =>
  source === readySpecs ? [] : chooseWaiting(scenarioNames(text), source.tasks);

/** Та же возможность во всех изменениях, которые её затрагивают. */
const readChanged = (capability: string) =>
  findSources()
    .filter((source) => source !== readySpecs)
    .flatMap(({ folder, tasks }) => {
      const text = readIfExists(join(folder, capability, "spec.md"));
      return text === undefined ? [] : { text, tasks };
    });

/** Сценарии готовой спецификации, которые заменило законченное изменение. */
const findOutdated = ({ source, capability, text }: Spec): string[] =>
  source === readySpecs ? findReplaced(text, readChanged(capability)) : [];

/** Полные названия сценариев, которые Cucumber не выполняет. */
export const readExcepted = (): Set<string | undefined> =>
  new Set(readExceptions(readIfExists(exceptionsFile) ?? "").map(({ scenario }) => scenario));

/** Сценарии, которые Cucumber может выполнить, то есть все, кроме записанных в исключениях. */
export const findPossible = (
  { capability, text }: Spec,
  excepted: ReadonlySet<string | undefined>,
): string[] => scenarioNames(text).filter((name) => !excepted.has(fullName(capability, name)));

/** Сценарии, которые пора выполнять: Cucumber это может, задачи они не ждут, и их не заменили. */
export function findRunnable(spec: Spec, excepted: ReadonlySet<string | undefined>): string[] {
  const idle = [...findWaiting(spec), ...findOutdated(spec)];
  return findPossible(spec, excepted).filter((name) => !idle.includes(name));
}

/** Сценарии, которые выполнил бы Cucumber без отбора. */
export function listRunnable(): Scenario[] {
  const excepted = readExcepted();
  return findSources()
    .flatMap(readSpecs)
    .flatMap((spec) =>
      findRunnable(spec, excepted).map((name) => ({ capability: spec.capability, name })),
    );
}
