const heading = /^#+ /;
const step = /^- \*\*(GIVEN|WHEN|THEN|AND)\*\* (.+)$/;
const tableEdge = /^\|[-| :]+\|$/;
const keywords: Record<string, string> = { GIVEN: "Given", WHEN: "When", THEN: "Then", AND: "And" };

const scenarioHeading = /^#### Scenario: (.+)$/;
const requirementHeading = /^### Requirement: (.+)$/;
const never = () => false;

const isStep = (line = "") => step.test(line);
const isTableRow = (line = "") => line.startsWith("|");
const isBlank = (line: string | undefined) => line?.trim() === "";

/** Название сценария, если строка является его заголовком. */
export const scenarioNameIn = (line = "") => line.match(scenarioHeading)?.[1];
/** Название требования, если строка является его заголовком. */
export const requirementNameIn = (line = "") => line.match(requirementHeading)?.[1];

function linesToNextHeading(lines: string[]): string[] {
  const end = lines.findIndex((line) => heading.test(line));
  return end === -1 ? lines : lines.slice(0, end);
}

/** Есть ли в сценарии таблица примеров. */
const hasExamples = (linesAfter: string[]): boolean =>
  linesToNextHeading(linesAfter).some(isTableRow);

function translateTableRow(line: string, previous: string | undefined): string {
  if (isStep(previous)) throw new Error("перед таблицей нужна пустая строка");
  return tableEdge.test(line) ? "" : line;
}

function translateStep(line: string): string {
  if (!isStep(line)) throw new Error(`не понимаю «${line}»`);
  return line.replace(step, (_line, keyword, text) => `${keywords[keyword]} ${text}`);
}

/** Сценарии спецификации по порядку. Текст кончается там, где начинается следующий заголовок. */
export function readScenarios(spec: string): { name: string; text: string }[] {
  const lines = spec.split("\n");
  return lines.flatMap((line, index) => {
    const name = scenarioNameIn(line);
    if (name === undefined) return [];
    return {
      name,
      text: linesToNextHeading(lines.slice(index + 1))
        .join("\n")
        .trim(),
    };
  });
}

/** Названия сценариев спецификации по порядку. */
export const scenarioNames = (spec: string): string[] =>
  readScenarios(spec).map(({ name }) => name);

/**
 * Переводит спецификацию OpenSpec на язык Cucumber строка в строку. Номера строк совпадают,
 * поэтому сообщение об ошибке указывает на нужное место спецификации. Сценарий, который сейчас
 * не выполняется, получает метку на пустой строке перед заголовком. Cucumber понимает метку только
 * на отдельной строке, поэтому без пустой строки перевод останавливается с ошибкой.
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
    if (isTableRow(line)) return translateTableRow(line, lines[index - 1]);
    if (isBlank(line)) return isTableRow(lines[index + 1]) ? "Examples:" : "";
    return translateStep(line);
  }

  function translateLine(line: string, index: number): string {
    if (opensSkipped(line) && !isBlank(lines[index - 1])) {
      throw new Error("перед сценарием, который не выполняется, нужна пустая строка");
    }
    if (heading.test(line)) {
      isInScenario = scenarioNameIn(line) !== undefined;
      return translateHeading(line, index);
    }
    if (isBlank(line) && opensSkipped(lines[index + 1])) return "@skipped";
    return isInScenario ? translateScenarioLine(line, index) : "";
  }

  return lines
    .map((line, index) => {
      try {
        return translateLine(line, index);
      } catch (error) {
        throw new Error(`${capability}, строка ${index + 1}: ${(error as Error).message}`);
      }
    })
    .join("\n");
}
