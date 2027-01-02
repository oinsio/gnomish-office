import type { Scenario } from "../browser-results/browser-results.ts";
import { fullName } from "../scenarios/scenario-selection.ts";
import { type ChoiceByChange, chosenCapabilities } from "./choose-by-change.ts";

// Requirement: tooling/check-layers / Пропуск отбора
/** Называет упавшие сценарии, которые отбор по правке ветки не выбрал бы. */
export function describeMissed(failed: Scenario[], choose: () => ChoiceByChange): string {
  if (failed.length === 0) return "";
  const choice = choose();
  if (choice.kind === "failed") {
    return `Пропуски отбора не считались, потому что ${choice.reason}\n`;
  }
  const chosen = chosenCapabilities(choice);
  if (!chosen) return "";
  const missed = failed.filter(({ capability }) => !chosen.includes(capability));
  const names = new Set(missed.map(({ capability, name }) => fullName(capability, name)));
  return [...names].map((name) => `Отбор по правке пропустил бы: ${name}\n`).join("");
}
