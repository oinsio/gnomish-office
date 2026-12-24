import type { Problem } from "./problem.ts";
import type { Change } from "./project.ts";
import { scenariosOf } from "./spec.ts";

// Requirement: tooling/requirement-links / Сценарии в задачах
/** Находит в задачах изменения сценарии, которых нет в его спецификациях. */
export function checkTasks({ name, tasksFile, tasks, specs }: Change): Problem[] {
  const known = new Set(specs.flatMap(scenariosOf).map((scenario) => scenario.name));
  return tasks.flatMap(({ line, scenarios }) =>
    scenarios
      .filter((scenario) => !known.has(scenario))
      .map((scenario) => ({
        file: tasksFile,
        line,
        message: `Задача называет сценарий «${scenario}», а в спецификациях ${name} его нет.`,
        advice: "Перепиши название из спецификации знак в знак.",
      })),
  );
}
