import { fullName } from "../scenarios/scenario-selection.ts";
import type { Scenario } from "./browser-results.ts";
import type { FailedChoice } from "./choose-by-change.ts";
import type { Choice } from "./choose-capabilities.ts";
import { chosenCapabilities } from "./describe-choice.ts";

// Requirement: tooling/check-layers / Пропуск отбора
/** Называет упавшие сценарии, которые отбор по правке ветки не выбрал бы. */
export function describeMissed(failed: Scenario[], choose: () => Choice | FailedChoice): string {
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
