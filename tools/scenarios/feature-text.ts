const heading = /^#+ /;
const step = /^- \*\*(GIVEN|WHEN|THEN|AND)\*\* (.+)$/;
const tableEdge = /^\|[-| :]+\|$/;
const keywords: Record<string, string> = { GIVEN: "Given", WHEN: "When", THEN: "Then", AND: "And" };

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
  if (line.trim() === "") return isTableRow(next) ? "Examples:" : "";
  if (!isStep(line)) throw new Error(`не понимаю «${line}»`);
  return line.replace(step, (_line, keyword, text) => `${keywords[keyword]} ${text}`);
}

/**
 * Переводит спецификацию OpenSpec на язык Cucumber строка в строку. Номера строк совпадают,
 * поэтому сообщение об ошибке указывает на нужное место спецификации.
 */
export function toFeatureText(capability: string, spec: string): string {
  const lines = spec.split("\n");
  let isInScenario = false;

  function translateHeading(line: string, index: number): string {
    const scenario = line.match(/^#### Scenario: (.+)$/)?.[1];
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
      return isInScenario ? translateScenarioLine(line, index) : "";
    })
    .join("\n");
}
