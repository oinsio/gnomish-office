const heading = /^#+ /;
const step = /^- \*\*(GIVEN|WHEN|THEN|AND)\*\* (.+)$/;
const tableEdge = /^\|[-| :]+\|$/;
const keywords: Record<string, string> = { GIVEN: "Given", WHEN: "When", THEN: "Then", AND: "And" };

const scenarioHeading = /^#### Scenario: (.+)$/;
const requirementHeading = /^### Requirement: (.+)$/;
const never = () => false;

const isStep = (line = "") => step.test(line);
const isTableRow = (line = "") => line.startsWith("|");
const isBlank = (line: string) => line.trim() === "";

/** Название сценария, если строка является его заголовком. */
export const scenarioNameIn = (line = "") => line.match(scenarioHeading)?.[1];
/** Название требования, если строка является его заголовком. */
export const requirementNameIn = (line = "") => line.match(requirementHeading)?.[1];

/** Есть ли в сценарии таблица примеров. Он кончается там, где начинается следующий заголовок. */
function hasExamples(linesAfter: string[]): boolean {
  const end = linesAfter.findIndex((line) => heading.test(line));
  return linesAfter.slice(0, end === -1 ? undefined : end).some(isTableRow);
}

function translateTableRow(line: string, previous: string | undefined): string {
  if (isStep(previous)) throw new Error("перед таблицей нужна пустая строка");
  return tableEdge.test(line) ? "" : line;
}

function translateStep(line: string): string {
  if (!isStep(line)) throw new Error(`не понимаю «${line}»`);
  return line.replace(step, (_line, keyword, text) => `${keywords[keyword]} ${text}`);
}

/** Названия сценариев спецификации по порядку. */
export const scenarioNames = (spec: string): string[] =>
  spec.split("\n").flatMap((line) => scenarioNameIn(line) ?? []);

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

  const opensSkipped = (line: string | undefined) => {
    const scenario = scenarioNameIn(line);
    return scenario !== undefined && isSkipped(scenario);
  };

  function translateHeading(line: string, index: number): string {
    const scenario = scenarioNameIn(line);
    if (scenario) {
      const kind = hasExamples(lines.slice(index + 1)) ? "Scenario Outline" : "Scenario";
      return `${kind}: ${scenario}`;
    }
    const requirement = requirementNameIn(line);
    if (requirement) return `Rule: ${requirement}`;
    return line.startsWith("# ") ? `Feature: ${capability}` : "";
  }

  function translateScenarioLine(line: string, index: number): string {
    try {
      if (isTableRow(line)) return translateTableRow(line, lines[index - 1]);
      if (isBlank(line)) return isTableRow(lines[index + 1]) ? "Examples:" : "";
      return translateStep(line);
    } catch (error) {
      throw new Error(`${capability}, строка ${index + 1}: ${(error as Error).message}`);
    }
  }

  return lines
    .map((line, index) => {
      if (heading.test(line)) {
        isInScenario = scenarioNameIn(line) !== undefined;
        return translateHeading(line, index);
      }
      if (isBlank(line) && opensSkipped(lines[index + 1])) return "@skipped";
      return isInScenario ? translateScenarioLine(line, index) : "";
    })
    .join("\n");
}
