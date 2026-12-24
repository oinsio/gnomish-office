import type { Problem } from "./problem.ts";

/** Формы слова для одного, двух и пяти: «сценарий», «сценария», «сценариев». */
type Forms = [one: string, few: string, many: string];

const scenarioForms: Forms = ["сценарий", "сценария", "сценариев"];
const changeForms: Forms = ["изменение", "изменения", "изменений"];
const exceptionForms: Forms = ["исключение", "исключения", "исключений"];

const rules = new Intl.PluralRules("ru");

function count(amount: number, [one, few, many]: Forms): string {
  const rule = rules.select(amount);
  return `${amount} ${rule === "one" ? one : rule === "few" ? few : many}`;
}

const describeProblem = ({ file, line, message, advice }: Problem) =>
  `${file}:${line}\n  ${message}\n  Как исправить: ${advice}\n\n`;

// Requirement: tooling/requirement-links / Понятное сообщение
export const describeProblems = (problems: Problem[]): string =>
  `${problems.map(describeProblem).join("")}Найдено ошибок: ${problems.length}\n`;

type Counts = { changes: number; scenarios: number; exceptions: number };

export function describeSuccess({ changes, scenarios, exceptions }: Counts): string {
  const checked = `${count(changes, changeForms)}, ${count(scenarios, scenarioForms)}`;
  return `Ошибок в связях нет. Проверено: ${checked} и ${count(exceptions, exceptionForms)}\n`;
}

/** Говорит, сколько сценариев ждёт в каждом изменении, чтобы о них не забыли. */
export const describeWaiting = (changes: { name: string; waiting: string[] }[]): string =>
  changes
    .filter(({ waiting }) => waiting.length > 0)
    .map(
      ({ name, waiting }) =>
        `Ждут своих задач в ${name}: ${count(waiting.length, scenarioForms)}\n`,
    )
    .join("");
