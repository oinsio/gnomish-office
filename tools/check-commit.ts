import { readUncommitted } from "./change-selection/changed-files.ts";
import { chooseByChange, chosenCapabilities } from "./change-selection/choose-by-change.ts";
import { describeChoice } from "./change-selection/describe-choice.ts";
import { hasPassed, runAndRemember } from "./check-memory/check-memory.ts";
import { commitChecks } from "./run-checks.ts";
import { capabilitiesVariable } from "./scenarios/scenario-selection.ts";
import { countRunnable } from "./scenarios/spec-files.ts";

// Requirement: tooling/check-layers / Сценарии по правке
const choice = chooseByChange(readUncommitted);
const chosen = chosenCapabilities(choice);

if (hasPassed(chosen)) {
  process.stdout.write(
    "Эти файлы уже прошли проверку, поэтому она не повторяется. Проверить всё заново: npm run check:full\n",
  );
} else {
  process.stdout.write(describeChoice(choice, countRunnable()));
  if (chosen) process.env[capabilitiesVariable] = chosen.join(" ");
  await runAndRemember(commitChecks, chosen);
}
