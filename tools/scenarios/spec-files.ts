import { globSync, readFileSync } from "node:fs";
import { readScenarios, scenarioNames } from "./feature-text.ts";
import { findReplaced } from "./replaced-requirements.ts";
import {
  chooseWaiting,
  exceptionsFile,
  fullName,
  readExceptions,
  type Scenario,
} from "./scenario-selection.ts";

export const changesFolder = "openspec/changes";

/** Файлы, по которым видно, какие сценарии есть и какие пора выполнять: путь и текст. */
export type SpecFiles = ReadonlyMap<string, string>;

/** Готовые спецификации или одно изменение. */
export type Source = { name: string; tasks?: string | undefined };
export type Spec = { source: Source; capability: string; text: string };

/** Все спецификации проекта. Архивные сюда не входят. */
export type Specifications = {
  specs: Spec[];
  /** Полные названия сценариев, которые Cucumber не выполняет. */
  excepted: ReadonlySet<string | undefined>;
};

const readySpecs: Source = { name: "specs" };

/** Например: `openspec/specs/app/bell/spec.md`. */
const readySpec = /^openspec\/specs\/(?<capability>.+)\/spec\.md$/;
/** Например: `openspec/changes/add-bell/specs/app/bell/spec.md`. Папка архива изменением не считается. */
const changedSpec =
  /^openspec\/changes\/(?!archive\/)(?<change>[^/]+)\/specs\/(?<capability>.+)\/spec\.md$/;
/** Например: `openspec/changes/add-bell/tasks.md`. */
const changeTasks = /^openspec\/changes\/(?!archive\/)[^/]+\/tasks\.md$/;

/** Зависит ли от файла, какие сценарии есть и какие из них пора выполнять. */
export const isSpecFile = (path: string) =>
  path === exceptionsFile || [readySpec, changedSpec, changeTasks].some((form) => form.test(path));

/** Эти файлы в том виде, в каком они лежат на диске. */
export const readSpecFiles = (): SpecFiles =>
  new Map(
    globSync("openspec/**/*.md", { exclude: [`${changesFolder}/archive`] })
      .filter(isSpecFile)
      .map((path) => [path, readFileSync(path, "utf8")]),
  );

/**
 * Разбирает файлы по алфавиту. Части сценариев считают на разных серверах, поэтому порядок не должен
 * зависеть от того, как файлы перечислил диск.
 */
export function readSpecifications(files: SpecFiles): Specifications {
  const paths = [...files.keys()].sort();
  const textOf = (path: string) => files.get(path) ?? "";

  const ready = paths.flatMap((path) => {
    const { capability } = path.match(readySpec)?.groups ?? {};
    return capability ? { source: readySpecs, capability, text: textOf(path) } : [];
  });
  const changed = paths.flatMap((path) => {
    const { change, capability } = path.match(changedSpec)?.groups ?? {};
    if (!change || !capability) return [];
    const source = { name: change, tasks: files.get(`${changesFolder}/${change}/tasks.md`) };
    return { source, capability, text: textOf(path) };
  });
  const exceptions = readExceptions(textOf(exceptionsFile));
  return {
    specs: [...ready, ...changed],
    excepted: new Set(exceptions.map(({ scenario }) => scenario)),
  };
}

/** Сценарии изменения, которые ждут своей задачи. */
const findWaiting = ({ source, text }: Spec): string[] =>
  source === readySpecs ? [] : chooseWaiting(scenarioNames(text), source.tasks);

/** Сценарии готовой спецификации, которые заменило законченное изменение. */
function findOutdated({ source, capability, text }: Spec, { specs }: Specifications): string[] {
  if (source !== readySpecs) return [];
  const changes = specs
    .filter((each) => each.source !== readySpecs && each.capability === capability)
    .map((each) => ({ text: each.text, tasks: each.source.tasks }));
  return findReplaced(text, changes);
}

/** Сценарии, которые Cucumber может выполнить, то есть все, кроме записанных в исключениях. */
export const findPossible = ({ capability, text }: Spec, { excepted }: Specifications): string[] =>
  scenarioNames(text).filter((name) => !excepted.has(fullName(capability, name)));

/** Сценарии, которые пора выполнять: Cucumber это может, задачи они не ждут, и их не заменили. */
export function findRunnable(spec: Spec, all: Specifications): string[] {
  const idle = [...findWaiting(spec), ...findOutdated(spec, all)];
  return findPossible(spec, all).filter((name) => !idle.includes(name));
}

/** Сценарий, который пора выполнять. В текст входит и таблица примеров. */
export type RunnableScenario = Scenario & { text: string };

/** Сценарии, которые выполнил бы Cucumber без отбора. */
export const listRunnable = (all: Specifications): RunnableScenario[] =>
  all.specs.flatMap((spec) => {
    const runnable = findRunnable(spec, all);
    return readScenarios(spec.text)
      .filter(({ name }) => runnable.includes(name))
      .map(({ name, text }) => ({ capability: spec.capability, name, text }));
  });
