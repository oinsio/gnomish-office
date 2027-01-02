import { fullName } from "../scenarios/scenario-selection.ts";
import {
  listRunnable,
  type RunnableScenario,
  type Specifications,
} from "../scenarios/spec-files.ts";

/** Сценарий с тем же названием и тем же текстом даст прежний ответ, где бы он ни был записан. */
const contents = ({ capability, name, text }: RunnableScenario) =>
  `${fullName(capability, name)}\n${text}`;

// Requirement: tooling/check-layers / Изменён текст сценария
/** Полные названия сценариев, которые появились среди выполняемых или поменяли текст. */
export function findNewOrChanged(before: Specifications, now: Specifications): string[] {
  const known = new Set(listRunnable(before).map(contents));
  return listRunnable(now)
    .filter((scenario) => !known.has(contents(scenario)))
    .map(({ capability, name }) => fullName(capability, name));
}
