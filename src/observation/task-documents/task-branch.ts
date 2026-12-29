const branchFolder = "gnomish/";
const inconvenient = /[^A-Za-z0-9._-]/g;
const hyphenRun = /-{2,}/g;
/** Точки и дефисы по краям: `.github-155.` */
const looseEdges = /^[.-]+|[.-]+$/g;
/** Git не разрешает ветку с таким концом. */
const forbiddenEnd = ".lock";

// Requirement: observation/task-documents / Откуда берутся документы задачи
/** Ветка, в которой фабрика ведёт задачу. `undefined`, если из идентификатора название не получить. */
export function nameTaskBranch(taskId: string): string | undefined {
  const name = taskId.replace(inconvenient, "-").replace(hyphenRun, "-").replace(looseEdges, "");
  return name === "" || name.endsWith(forbiddenEnd) ? undefined : `${branchFolder}${name}`;
}
