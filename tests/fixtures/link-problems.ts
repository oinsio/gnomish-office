import { createCatalog } from "../../tools/requirement-links/catalog.ts";
import { findProblems } from "../../tools/requirement-links/find-problems.ts";
import { readProject } from "../../tools/requirement-links/project.ts";
import { editFile, linkedProjectFiles, type ProjectFiles } from "./linked-project.ts";

export const proposal = "openspec/changes/add-bell/proposal.md";
export const domain = "openspec/changes/add-bell/domain.md";
export const bellSpec = "openspec/changes/add-bell/specs/app/bell/spec.md";
export const tasks = "openspec/changes/add-bell/tasks.md";
export const launchSpec = "openspec/specs/app/launch/spec.md";
export const exceptions = "openspec/test-exceptions.md";

/** Номер строки, в которой впервые встречается текст. */
const lineOf = (text: string, part: string) => text.slice(0, text.indexOf(part)).split("\n").length;

/** Готовит верный проект, вносит правку и возвращает ошибки, которые нашла программа. */
export function problemsAfter(change: (files: ProjectFiles) => void) {
  const files = linkedProjectFiles();
  change(files);
  const project = readProject(files);
  const problems = findProblems(project, createCatalog(project.specs, project.changes));
  return problems.map(({ file, line, message }) => ({ file, line, message }));
}

/** Заменяет в файле один кусок текста другим. */
export const replace = (path: string, from: string, to: string) => (files: ProjectFiles) =>
  editFile(files, path, (text) => text.replace(from, to));

/** Добавляет текст в конец файла. */
export const append = (path: string, addition: string) => (files: ProjectFiles) =>
  editFile(files, path, (text) => text + addition);

/** Делает правки по очереди. */
export const all =
  (...changes: ((files: ProjectFiles) => void)[]) =>
  (files: ProjectFiles) => {
    for (const change of changes) change(files);
  };

/** Место, в котором после правки стоит текст. */
export function placeOf(change: (files: ProjectFiles) => void, path: string, part: string) {
  const files = linkedProjectFiles();
  change(files);
  return { file: path, line: lineOf(files.get(path) ?? "", part) };
}
