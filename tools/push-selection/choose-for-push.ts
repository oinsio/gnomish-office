import {
  findBranchStart,
  mainBranch,
  readChangesSince,
} from "../change-selection/changed-files.ts";
import { findNewOrChanged } from "../change-selection/changed-scenarios.ts";
import type { ChangedFile } from "../change-selection/choose-capabilities.ts";
import { readSpecFilesAt } from "../change-selection/commit-files.ts";
import { roleOf } from "../change-selection/selection-rules.ts";
import { isSpecFile, readSpecFiles, readSpecifications } from "../scenarios/spec-files.ts";
import type { PushedRef } from "./pushed-refs.ts";

/** Какие сценарии нужны для отправки и почему. Если нужны все, списка нет. */
export type PushChoice = { scenarios?: string[]; because: string };

/** Такая правка не меняет ни приложения, ни тестов. */
const isText = ({ path }: ChangedFile) => roleOf(path).kind === "document" || isSpecFile(path);

// Requirement: tooling/check-layers / Отправка без правок приложения
/** Выбирает сценарии по тому, что изменилось с прошлой отправки. Новую ветку сравнивает с `main`. */
function chooseSincePrevious({ previous }: PushedRef): PushChoice {
  const base = previous ? "прошлой отправкой" : mainBranch;
  try {
    const start = previous ?? findBranchStart();
    const other = readChangesSince(start).find((file) => !isText(file));
    if (other) {
      const event = other.isDeleted ? "удалён" : "изменён";
      return { because: `в сравнении с ${base} ${event} ${other.path}` };
    }
    const scenarios = findNewOrChanged(
      readSpecifications(readSpecFilesAt(start)),
      readSpecifications(readSpecFiles()),
    );
    return { scenarios, because: `в сравнении с ${base} приложение и тесты не изменились` };
  } catch (error) {
    return { because: `сравнить с ${base} не удалось: ${(error as Error).message}` };
  }
}

/** Один коммит могут отправить сразу в несколько веток. Тогда нужно всё, что нужно каждой из них. */
export function chooseForPush(refs: PushedRef[]): PushChoice | undefined {
  const choices = refs.map(chooseSincePrevious);
  const needingAll = choices.find(({ scenarios }) => !scenarios);
  if (needingAll) return needingAll;
  const needed = new Set(choices.flatMap(({ scenarios = [] }) => scenarios));
  return choices[0] && { ...choices[0], scenarios: [...needed] };
}
