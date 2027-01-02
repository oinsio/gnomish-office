import { readUncommitted } from "./change-selection/changed-files.ts";
import { chooseByChange, chosenScenarios } from "./change-selection/choose-by-change.ts";
import { describeChoice } from "./change-selection/describe-choice.ts";
import { alreadyPassedText, hasPassed, runAndRemember } from "./check-memory/check-memory.ts";
import { commitChecks } from "./run-checks.ts";
import { listRunnable, readSpecFiles, readSpecifications } from "./scenarios/spec-files.ts";

// Requirement: tooling/check-layers / Сценарии по правке
const choice = chooseByChange(readUncommitted);
const runnable = listRunnable(readSpecifications(readSpecFiles()));
const chosen = chosenScenarios(choice, runnable);

if (hasPassed(chosen)) {
  process.stdout.write(alreadyPassedText);
} else {
  process.stdout.write(describeChoice(choice, runnable));
  await runAndRemember(commitChecks, chosen);
}
