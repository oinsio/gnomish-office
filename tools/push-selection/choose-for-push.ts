import {
  type ChangedFile,
  describeChange,
  findBranchStart,
  mainBranch,
  readEditSince,
} from "../change-selection/changed-files.ts";
import { findNewOrChanged } from "../change-selection/changed-scenarios.ts";
import { readSpecFilesAt } from "../change-selection/commit-files.ts";
import { type FileRole, roleOf } from "../change-selection/selection-rules.ts";
import { allScenarios, type NeededScenarios } from "../scenarios/chosen-scenarios.ts";
import { readSpecFiles, readSpecifications } from "../scenarios/spec-files.ts";
import type { PushedRef } from "./pushed-refs.ts";

/** Какие сценарии нужны для отправки и почему. */
export type PushChoice = { scenarios: NeededScenarios; because: string };

/** Правка таких файлов не меняет ни приложения, ни тестов. */
const textRoles: FileRole[] = ["document", "scenarioTexts"];
const isText = ({ path }: ChangedFile) => textRoles.includes(roleOf(path));

// Requirement: tooling/check-layers / Отправка без правок приложения
/** Выбирает сценарии по тому, что изменилось с прошлой отправки. Новую ветку сравнивает с `main`. */
function chooseSincePrevious({ previous }: PushedRef): PushChoice {
  const base = previous ? "прошлой отправкой" : mainBranch;
  const chooseAll = (because: string): PushChoice => ({ scenarios: allScenarios, because });
  try {
    const start = previous ?? findBranchStart();
    const other = readEditSince(start).files.find((file) => !isText(file));
    if (other) return chooseAll(`в сравнении с ${base} ${describeChange(other)}`);
    const scenarios = findNewOrChanged(
      readSpecifications(readSpecFilesAt(start)),
      readSpecifications(readSpecFiles()),
    );
    return { scenarios, because: `в сравнении с ${base} приложение и тесты не изменились` };
  } catch (error) {
    return chooseAll(`сравнить с ${base} не удалось: ${(error as Error).message}`);
  }
}

/**
 * Один коммит могут отправить сразу в несколько веток. Тогда нужно всё, что нужно каждой из них. Если
 * веток нет, то и выбирать нечего.
 */
export function chooseForPush(refs: PushedRef[]): PushChoice | undefined {
  const choices = refs.map(chooseSincePrevious);
  const needingAll = choices.find(({ scenarios }) => scenarios === allScenarios);
  if (needingAll) return needingAll;
  const [first] = choices;
  const needed = new Set(choices.flatMap(({ scenarios }) => scenarios));
  return first && { scenarios: [...needed], because: first.because };
}
