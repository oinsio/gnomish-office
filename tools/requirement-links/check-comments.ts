import { fullName } from "../scenarios/scenario-selection.ts";
import type { Catalog } from "./catalog.ts";
import { Below, type LinkComment } from "./link-comments.ts";
import type { Problem } from "./problem.ts";

// Requirement: tooling/requirement-links / Ссылки из кода и тестов
/** Проверяет, что комментарий называет существующее и что под комментарием со сценарием стоит тест. */
export function checkComment(comment: LinkComment, catalog: Catalog): Problem[] {
  const { file, line, kind, capability, name, below } = comment;
  const isScenario = kind === "Scenario";
  const known = isScenario ? catalog.scenarios : catalog.requirements;
  if (!known.has(fullName(capability, name))) {
    const message = `${isScenario ? "Сценария" : "Требования"} «${name}» нет в ${capability}.`;
    const advice = "Перепиши путь и название из спецификации знак в знак или убери комментарий.";
    return [{ file, line, message, advice }];
  }
  if (isScenario && below === Below.other) {
    const message = `Комментарий со сценарием «${name}» стоит не над тестом.`;
    const advice = "Поставь его прямо над `test(` или `it(`, который проверяет этот сценарий.";
    return [{ file, line, message, advice }];
  }
  return [];
}
