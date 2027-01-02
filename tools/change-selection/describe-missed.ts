import { fullName, type Scenario } from "../scenarios/scenario-selection.ts";
import type { ChoiceByChange } from "./choose-by-change.ts";

/** Сценарии, о которых отбор ничего не обещал, потому что отложил их намеренно. */
const isPutOff = (choice: ChoiceByChange) => choice.kind === "some" && choice.unknown !== undefined;

// Requirement: tooling/check-layers / Пропуск отбора
/** Называет упавшие сценарии, которые отбор по правке ветки не выбрал бы. */
export function describeMissed(failed: Scenario[], choose: () => ChoiceByChange): string {
  if (failed.length === 0) return "";
  const choice = choose();
  if (choice.kind === "failed") {
    return `Пропуски отбора не считались, потому что ${choice.reason}\n`;
  }
  if (isPutOff(choice)) return "";
  const names = new Set(failed.map(({ capability, name }) => fullName(capability, name)));
  const missed = names.difference(new Set(choice.kind === "some" ? choice.linked : []));
  return [...missed].map((name) => `Отбор по правке пропустил бы: ${name}\n`).join("");
}
