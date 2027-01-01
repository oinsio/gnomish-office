import {
  chooseWaiting,
  type ExceptionEntry,
  exceptionsFile,
  fullName,
  readExceptions,
  readTasks,
  type Task,
} from "../scenarios/scenario-selection.ts";
import { type LinkComment, readLinkComments } from "./link-comments.ts";
import { type NumberedItem, readProposal, readRules } from "./numbered-items.ts";
import type { Problem, Report } from "./problem.ts";
import { readSpec, type Spec, scenariosOf } from "./spec.ts";

/** Файлы проекта: путь от его корня и текст. */
export type ProjectFiles = ReadonlyMap<string, string>;

export type Change = {
  name: string;
  /** Предложение и правила предметной области. */
  items: NumberedItem[];
  specs: Spec[];
  tasksFile: string;
  tasks: Task[];
  /** Полные названия сценариев, которые ждут своей задачи. */
  waiting: string[];
};

export type Project = {
  specs: Spec[];
  changes: Change[];
  /** Номера изменений, по именам. Архивные изменения сюда тоже входят. */
  numbers: ReadonlyMap<string, ReadonlySet<string>>;
  exceptions: ExceptionEntry[];
  comments: LinkComment[];
  codeFiles: ReadonlySet<string>;
  /** Что не удалось разобрать. */
  problems: Problem[];
};

const specsFolder = "openspec/specs/";
/** Папки с кодом и тестами. */
export const codeFolders = ["src", "models", "tests", "tools", "bin"];
const isCode = (path: string) => codeFolders.some((folder) => path.startsWith(`${folder}/`));
/** Например: `openspec/changes/archive/2026/12/2026-12-24-launch-app/`. Год и месяц появляются позже. */
const archivedChange = /^openspec\/changes\/archive\/(?:.+\/)?\d{4}-\d{2}-\d{2}-([^/]+)\//;
/** Например: `openspec/changes/add-bell/`. Папка архива изменением не считается. */
const currentChange = /^openspec\/changes\/(?!archive\/)([^/]+)\//;

/** Папки изменений и их имена. */
function findFolders(files: ProjectFiles, place: RegExp): Map<string, string> {
  const found = [...files.keys()].flatMap((path) => {
    const [folder, name] = path.match(place) ?? [];
    return folder && name ? [[folder, name] as const] : [];
  });
  return new Map(found);
}

function readNumbers(files: ProjectFiles, folder: string, report: Report): NumberedItem[] {
  const proposal = `${folder}proposal.md`;
  const domain = `${folder}domain.md`;
  return [
    ...readProposal(proposal, files.get(proposal) ?? "", report),
    ...readRules(domain, files.get(domain) ?? "", report),
  ];
}

function readSpecs(files: ProjectFiles, folder: string, report: Report): Spec[] {
  const end = "/spec.md";
  return [...files]
    .filter(([path]) => path.startsWith(folder) && path.endsWith(end))
    .map(([path, text]) => readSpec(path, path.slice(folder.length, -end.length), text, report));
}

/** Собирает номера требований. Два архивных изменения с одним именем дополняют друг друга. */
function collectNumbers(changes: { name: string; items: NumberedItem[] }[]) {
  const numbers = new Map<string, Set<string>>();
  for (const { name, items } of changes) {
    const known = numbers.get(name) ?? new Set();
    numbers.set(name, known.union(new Set(items.map(({ id }) => id))));
  }
  return numbers;
}

function readChange(files: ProjectFiles, folder: string, name: string, report: Report): Change {
  const specs = readSpecs(files, `${folder}specs/`, report);
  const tasksFile = `${folder}tasks.md`;
  const tasks = files.get(tasksFile);
  const waiting = specs.flatMap((spec) => {
    const names = scenariosOf(spec).map((scenario) => scenario.name);
    return chooseWaiting(names, tasks).map((scenario) => fullName(spec.capability, scenario));
  });
  const items = readNumbers(files, folder, report);
  return { name, items, specs, tasksFile, tasks: readTasks(tasks ?? ""), waiting };
}

// Requirement: tooling/requirement-links / Архивные изменения
/** Превращает файлы проекта в списки, которые можно сверить между собой. */
export function readProject(files: ProjectFiles): Project {
  const problems: Problem[] = [];
  const report: Report = (problem) => problems.push(problem);
  // Ошибки архивных документов не ищем, из них нужны только номера.
  const ignore: Report = () => undefined;

  const changes = [...findFolders(files, currentChange)].map(([folder, name]) =>
    readChange(files, folder, name, report),
  );
  const archived = [...findFolders(files, archivedChange)].map(([folder, name]) => ({
    name,
    items: readNumbers(files, folder, ignore),
  }));
  const code = [...files].filter(([path]) => isCode(path));
  return {
    specs: readSpecs(files, specsFolder, report),
    changes,
    numbers: collectNumbers([...changes, ...archived]),
    exceptions: readExceptions(files.get(exceptionsFile) ?? ""),
    comments: code.flatMap(([path, text]) => readLinkComments(path, text, report)),
    codeFiles: new Set(code.map(([path]) => path)),
    problems,
  };
}
