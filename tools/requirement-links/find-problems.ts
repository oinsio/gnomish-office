import type { Catalog } from "./catalog.ts";
import { checkComment } from "./check-comments.ts";
import { checkExceptions } from "./check-exceptions.ts";
import { checkForgotten, checkNumbers } from "./check-numbers.ts";
import { checkSpec } from "./check-specs.ts";
import { checkTasks } from "./check-tasks.ts";
import type { Problem } from "./problem.ts";
import type { Project } from "./project.ts";

const byPlace = (a: Problem, b: Problem) =>
  a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1;

/** Находит в прочитанном проекте все разорванные связи. */
export function findProblems(project: Project, catalog: Catalog): Problem[] {
  const { changes, numbers } = project;
  const specs = [...project.specs, ...changes.flatMap((change) => change.specs)];
  return [
    ...project.problems,
    ...changes.flatMap(checkNumbers),
    ...changes.flatMap(checkForgotten),
    ...changes.flatMap(checkTasks),
    ...project.comments.flatMap((comment) => checkComment(comment, catalog)),
    ...checkExceptions(project, catalog),
    ...specs.flatMap((spec) => checkSpec(spec, numbers)),
  ].sort(byPlace);
}
