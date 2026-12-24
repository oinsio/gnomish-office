import { type ExceptionEntry, fullName } from "../scenarios/scenario-selection.ts";
import type { Catalog } from "./catalog.ts";
import { Below, type LinkComment } from "./link-comments.ts";
import type { Problem } from "./problem.ts";
import { exceptionsFile, type Project } from "./project.ts";

const isActiveTestOf = (comment: LinkComment, scenario: string, testFile: string) =>
  comment.kind === "Scenario" &&
  comment.file === testFile &&
  comment.below === Below.activeTest &&
  fullName(comment.capability, comment.name) === scenario;

/** Проверяет запись исключения. Сценарию, который ждёт своей задачи, тест ещё не нужен. */
function checkEntry(entry: ExceptionEntry, project: Project, catalog: Catalog) {
  const { text, scenario, testFile } = entry;
  if (!scenario || !testFile) {
    return {
      message: `Не понимаю запись «${text.trim()}».`,
      advice: "Запиши её так: `- app/launch / Обычный запуск => tests/launch.test.ts`",
    };
  }
  if (!catalog.scenarios.has(scenario)) {
    return {
      message: `Сценария «${scenario}» нет в спецификациях.`,
      advice: "Перепиши путь и название из спецификации знак в знак или убери запись.",
    };
  }
  if (!catalog.ready.has(scenario)) return;
  if (!project.codeFiles.has(testFile)) {
    return {
      message: `Файла ${testFile} нет среди кода и тестов.`,
      advice: "Назови файл, в котором лежит тест этого сценария.",
    };
  }
  if (project.comments.some((comment) => isActiveTestOf(comment, scenario, testFile))) return;
  const name = scenario.slice(scenario.indexOf(" / ") + " / ".length);
  return {
    message: `Сценарий «${name}» записан в исключения, а в ${testFile} у него нет действующего теста.`,
    advice: `Напиши тест и поставь прямо над ним \`// Scenario: ${scenario}\``,
  };
}

// Requirement: tooling/requirement-links / Список исключений
// Requirement: tooling/requirement-links / У исключения есть тест
/** Проверяет список сценариев, которые Cucumber не выполняет. */
export const checkExceptions = (project: Project, catalog: Catalog): Problem[] =>
  project.exceptions.flatMap((entry) => {
    const problem = checkEntry(entry, project, catalog);
    return problem ? { file: exceptionsFile, line: entry.line, ...problem } : [];
  });
