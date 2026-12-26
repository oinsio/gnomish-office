import { requirementNameIn, scenarioNameIn } from "./feature-text.ts";
import { readTasks } from "./scenario-selection.ts";

/** Спецификация одной возможности в изменении и файл с задачами этого изменения. */
export type ChangedSpec = { text: string; tasks: string | undefined };

/** Заголовок раздела, требования которого заменяют или удаляют готовые. */
const replacingSection = /^## (MODIFIED|REMOVED) /;

function isFinished({ tasks }: ChangedSpec): boolean {
  const all = readTasks(tasks ?? "");
  return all.length > 0 && all.every(({ isDone }) => isDone);
}

/** Требования, которые изменение заменяет или удаляет. */
function replacedIn({ text }: ChangedSpec): string[] {
  let isReplacing = false;
  return text.split("\n").flatMap((line) => {
    if (line.startsWith("## ")) isReplacing = replacingSection.test(line);
    return (isReplacing && requirementNameIn(line)) || [];
  });
}

/**
 * Сценарии готовой спецификации, которые больше не действуют: законченное изменение заменило или
 * удалило их требование. Новый текст выполняется из самого изменения.
 */
export function findReplaced(ready: string, changes: readonly ChangedSpec[]): string[] {
  const replaced = new Set(changes.filter(isFinished).flatMap(replacedIn));
  let requirement = "";
  return ready.split("\n").flatMap((line) => {
    requirement = requirementNameIn(line) ?? requirement;
    return (replaced.has(requirement) && scenarioNameIn(line)) || [];
  });
}
