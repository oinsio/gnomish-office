import { createCatalog } from "./catalog.ts";
import { findProblems } from "./find-problems.ts";
import { loadFiles } from "./load-files.ts";
import type { Problem } from "./problem.ts";
import { readProject } from "./project.ts";
import { describeProblems, describeSuccess, describeWaiting } from "./report.ts";

function fail(problems: Problem[]) {
  process.stdout.write(describeProblems(problems));
  process.exitCode = 1;
}

function checkLinks(root: string) {
  const { files, unreadable } = loadFiles(root);
  // Без части файлов сверка нашла бы ошибки там, где их нет.
  if (unreadable.length > 0) return fail(unreadable);

  const project = readProject(files);
  const catalog = createCatalog(project.specs, project.changes);
  const problems = findProblems(project, catalog);
  process.stdout.write(describeWaiting(project.changes));
  if (problems.length > 0) return fail(problems);
  process.stdout.write(
    describeSuccess({
      changes: project.changes.length,
      scenarios: catalog.scenarios.size,
      exceptions: project.exceptions.length,
    }),
  );
}

checkLinks(process.cwd());
