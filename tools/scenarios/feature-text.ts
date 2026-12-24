const heading = /^#+ /;
const step = /^- \*\*(GIVEN|WHEN|THEN|AND)\*\* (.+)$/;
const tableEdge = /^\|[-| :]+\|$/;
const keywords: Record<string, string> = { GIVEN: "Given", WHEN: "When", THEN: "Then", AND: "And" };

const scenarioHeading = /^#### Scenario: (.+)$/;
const never = () => false;

const isStep = (line = "") => step.test(line);
const isTableRow = (line = "") => line.startsWith("|");

/** Есть ли в сценарии таблица примеров. Он кончается там, где начинается следующий заголовок. */
function hasExamples(linesAfter: string[]): boolean {
  const end = linesAfter.findIndex((line) => heading.test(line));
  return linesAfter.slice(0, end === -1 ? undefined : end).some(isTableRow);
}

function translateTableRow(line: string, previous: string | undefined): string {
  if (isStep(previous)) throw new Error("перед таблицей нужна пустая строка");
  return tableEdge.test(line) ? "" : line;
}

function translateStep(line: string, next: string | undefined): string {
  if (isTableRow(next) && line.trim() === "") return "Examples:";
  if (line.trim() === "") return "";
  if (!isStep(line)) throw new Error(`не понимаю «${line}»`);
  return line.replace(step, (_line, keyword, text) => `${keywords[keyword]} ${text}`);
}

/** Названия сценариев спецификации по порядку. */
export const scenarioNames = (spec: string): string[] =>
  spec.split("\n").flatMap((line) => line.match(scenarioHeading)?.[1] ?? []);

/**
 * Переводит спецификацию OpenSpec на язык Cucumber строка в строку. Номера строк совпадают,
 * поэтому сообщение об ошибке указывает на нужное место спецификации. Сценарий, который сейчас
 * не выполняется, получает метку на пустой строке перед заголовком.
 */
export function toFeatureText(
  capability: string,
  spec: string,
  isSkipped: (scenario: string) => boolean = never,
): string {
  const lines = spec.split("\n");
  let isInScenario = false;

  const opensSkipped = (next = "") => {
    const scenario = next.match(scenarioHeading)?.[1];
    return scenario !== undefined && isSkipped(scenario);
  };

  function translateHeading(line: string, index: number): string {
    const scenario = line.match(scenarioHeading)?.[1];
    isInScenario = scenario !== undefined;
    if (scenario) {
      const kind = hasExamples(lines.slice(index + 1)) ? "Scenario Outline" : "Scenario";
      return `${kind}: ${scenario}`;
    }
    const requirement = line.match(/^### Requirement: (.+)$/)?.[1];
    if (requirement) return `Rule: ${requirement}`;
    return line.startsWith("# ") ? `Feature: ${capability}` : "";
  }

  function translateScenarioLine(line: string, index: number): string {
    try {
      return isTableRow(line)
        ? translateTableRow(line, lines[index - 1])
        : translateStep(line, lines[index + 1]);
    } catch (error) {
      throw new Error(`${capability}, строка ${index + 1}: ${(error as Error).message}`);
    }
  }

  return lines
    .map((line, index) => {
      if (heading.test(line)) return translateHeading(line, index);
      if (line.trim() === "" && opensSkipped(lines[index + 1])) return "@skipped";
      return isInScenario ? translateScenarioLine(line, index) : "";
    })
    .join("\n");
}
