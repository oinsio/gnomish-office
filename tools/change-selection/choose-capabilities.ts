import { type ImportGraph, withDependents } from "./import-graph.ts";
import { roleOf } from "./selection-rules.ts";

export type ChangedFile = { path: string; isDeleted: boolean };

/** Чьи сценарии нужно выполнить. */
export type Choice =
  | { kind: "some"; capabilities: string[] }
  | { kind: "all"; because: ChangedFile }
  | { kind: "documentsOnly" }
  | { kind: "noChanges" };

type Project = {
  readGraph: () => ImportGraph;
  /** Возможности, требования которых помечены в файле. */
  capabilitiesMarkedIn: (path: string) => string[];
  /** Возможности, которые описывает изменение. */
  capabilitiesOfChange: (change: string) => string[];
};

const byPath = (a: ChangedFile, b: ChangedFile) => (a.path < b.path ? -1 : 1);

/** Например: `src/bell/bell.test.ts`. */
const testFile = /\.test\.tsx?$/;

const isCode = ({ path }: ChangedFile) => roleOf(path).kind === "code";

// Requirement: tooling/check-layers / Когда выполняются все сценарии
/** Влияние такого файла не проследить, даже если построить граф импортов. */
const isUntraceable = (file: ChangedFile) =>
  roleOf(file.path).kind === "touchesAll" || (isCode(file) && file.isDeleted);

// Requirement: tooling/check-layers / Файл без связи
/** Если такой файл ни с чем не связан, его влияние неизвестно. Сами тесты выполняются всегда. */
const mustBeLinked = (file: ChangedFile) => isCode(file) && !testFile.test(file.path);

/** Возможности, с которыми файл связан. */
function capabilitiesLinkedWith(path: string, graph: ImportGraph, project: Project): string[] {
  const role = roleOf(path);
  switch (role.kind) {
    case "spec":
      return [role.capability];
    case "tasks":
      return project.capabilitiesOfChange(role.change);
    case "code":
      return [...withDependents(graph, path)].flatMap(project.capabilitiesMarkedIn);
    case "document":
    case "touchesAll":
      return [];
  }
}

// Requirement: tooling/check-layers / Связь через код
// Requirement: tooling/check-layers / Связь через спецификацию
/** Выбирает возможности, которые связаны с правкой. */
export function chooseCapabilities(changes: readonly ChangedFile[], project: Project): Choice {
  if (changes.length === 0) return { kind: "noChanges" };
  const files = changes.filter(({ path }) => roleOf(path).kind !== "document").sort(byPath);
  if (files.length === 0) return { kind: "documentsOnly" };

  const untraceable = files.find(isUntraceable);
  if (untraceable) return { kind: "all", because: untraceable };

  // Граф строится дольше всего остального, поэтому без правок в коде его не читаем.
  const graph: ImportGraph = files.some(isCode) ? project.readGraph() : new Map();
  const unknown = files.find((file) => isCode(file) && !graph.has(file.path));
  if (unknown) return { kind: "all", because: unknown };

  const links = files.map((file) => ({
    file,
    capabilities: capabilitiesLinkedWith(file.path, graph, project),
  }));
  const unlinked = links.find((link) => mustBeLinked(link.file) && link.capabilities.length === 0);
  if (unlinked) return { kind: "all", because: unlinked.file };

  const capabilities = new Set(links.flatMap((link) => link.capabilities));
  return { kind: "some", capabilities: [...capabilities].sort() };
}
