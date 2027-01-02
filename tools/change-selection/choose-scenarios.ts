import { fullName, type Scenario } from "../scenarios/scenario-selection.ts";
import type { ChangedFile } from "./changed-files.ts";
import { type ImportGraph, withDependents } from "./import-graph.ts";
import { roleOf } from "./selection-rules.ts";

/** Сценарии, которые нужны из-за правки. */
export type ChosenByEdit = {
  kind: "some";
  /** Полные названия сценариев, которые связаны с правкой. */
  linked: string[];
  /** Файл, влияние которого неизвестно. Из-за него нужно ещё по сценарию из каждой возможности. */
  unknown: ChangedFile | undefined;
};

/** Что выбрано по правке. */
export type Choice = ChosenByEdit | { kind: "documentsOnly" } | { kind: "noChanges" };

type Project = {
  /** Сценарии, которые пора выполнять. */
  runnable: Scenario[];
  readGraph: () => ImportGraph;
  /** Возможности, требования которых помечены в файле. */
  capabilitiesMarkedIn: (path: string) => string[];
  /** Сценарии, в которых есть фразы из этих файлов. */
  findUsing: (stepFiles: string[]) => string[];
  /** Сценарии, которые появились или поменяли текст. */
  findNewOrChanged: () => string[];
};

type CodeLink = { file: ChangedFile; capabilities: string[] };

/** Например: `src/bell/bell.test.ts`. */
const testFile = /\.test\.tsx?$/;

const byPath = (a: ChangedFile, b: ChangedFile) => (a.path < b.path ? -1 : 1);
const pathOf = ({ path }: ChangedFile) => path;

// Requirement: tooling/check-layers / Связь через код
/** Находит возможности, связанные с кодом. У удалённого файла связей уже не прочитать. */
function linkCode(files: ChangedFile[], project: Project): CodeLink[] {
  const isGraphNeeded = files.some(({ isDeleted }) => !isDeleted);
  // Граф строится дольше всего остального, поэтому без правок в коде его не читаем.
  const graph: ImportGraph = isGraphNeeded ? project.readGraph() : new Map();
  return files.map((file) => ({
    file,
    capabilities: file.isDeleted
      ? []
      : [...withDependents(graph, file.path)].flatMap(project.capabilitiesMarkedIn),
  }));
}

/** Сами тесты выполняются всегда, поэтому тесту рядом с кодом связь не нужна. */
const isUnlinked = ({ file, capabilities }: CodeLink) =>
  capabilities.length === 0 && !testFile.test(file.path);

function scenariosOf(capabilities: string[], { runnable }: Project): string[] {
  const linked = new Set(capabilities);
  return runnable
    .filter(({ capability }) => linked.has(capability))
    .map(({ capability, name }) => fullName(capability, name));
}

// Requirement: tooling/check-layers / Влияние файла неизвестно
/** Выбирает сценарии, которые связаны с правкой, и говорит, всё ли в ней понятно. */
export function chooseScenarios(changes: ChangedFile[], project: Project): Choice {
  if (changes.length === 0) return { kind: "noChanges" };
  const files = Object.groupBy(changes, ({ path }) => roleOf(path));
  const { document = [], scenarioTexts = [], steps = [], code = [], unknown = [] } = files;
  if (document.length === changes.length) return { kind: "documentsOnly" };

  const codeLinks = linkCode(code, project);
  const presentSteps = steps.filter(({ isDeleted }) => !isDeleted);
  const linked = [
    ...scenariosOf(
      codeLinks.flatMap(({ capabilities }) => capabilities),
      project,
    ),
    ...(presentSteps.length > 0 ? project.findUsing(presentSteps.map(pathOf)) : []),
    ...(scenarioTexts.length > 0 ? project.findNewOrChanged() : []),
  ];
  const [firstUnknown] = [
    ...unknown,
    ...steps.filter(({ isDeleted }) => isDeleted),
    ...codeLinks.filter(isUnlinked).map(({ file }) => file),
  ].sort(byPath);
  return { kind: "some", linked: [...new Set(linked)], unknown: firstUnknown };
}
