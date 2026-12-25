import { readUncommitted } from "./change-selection/changed-files.ts";
import { chooseByChange } from "./change-selection/choose-by-change.ts";
import { chosenCapabilities, describeChoice } from "./change-selection/describe-choice.ts";
import { commitChecks, runInOrder } from "./run-checks.ts";
import { capabilitiesVariable } from "./scenarios/scenario-selection.ts";
import { countRunnable } from "./scenarios/spec-files.ts";

// Requirement: tooling/check-layers / Сценарии по правке
const choice = chooseByChange(readUncommitted);
process.stdout.write(describeChoice(choice, countRunnable()));
const chosen = chosenCapabilities(choice);
if (chosen) process.env[capabilitiesVariable] = chosen.join(" ");

await runInOrder(commitChecks);
