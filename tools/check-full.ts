import { runAllChecks } from "./run-all-checks.ts";
import { allScenarios } from "./scenarios/chosen-scenarios.ts";

// Requirement: tooling/check-layers / Полная проверка
// Requirement: tooling/check-memory / Полная проверка выполняется всегда
await runAllChecks(allScenarios);
