import { isRequirementId } from "./prefixes.ts";
import type { Problem } from "./problem.ts";
import type { Project } from "./project.ts";
import { type Requirement, type Spec, scenariosOf } from "./spec.ts";

const example = "`**Implements**: FR1 of launch-app`";

/** У удаляемого требования строки об источнике может не быть. */
function checkSourceCount({ name, file, line, isRemoved, sourceLines }: Requirement): Problem[] {
  if (isRemoved || sourceLines.length === 1) return [];
  if (sourceLines.length === 0) {
    const message = `У требования «${name}» нет строки об источнике.`;
    return [{ file, line, message, advice: `Добавь после описания строку ${example}` }];
  }
  const message = `У требования «${name}» несколько строк об источнике.`;
  const advice = "Оставь одну строку, а источники раздели точкой с запятой.";
  return [{ file, line, message, advice }];
}

function checkSources(requirement: Requirement, numbers: Project["numbers"]): Problem[] {
  return requirement.sourceLines.flatMap(({ file, line, sources }) =>
    sources.flatMap(({ id, change }) => {
      const known = numbers.get(change);
      if (known?.has(id) && isRequirementId(id)) return [];
      return {
        file,
        line,
        message: known
          ? `Требование «${requirement.name}» ссылается на ${id}, а в изменении ${change} такого требования нет.`
          : `Требование «${requirement.name}» ссылается на изменение ${change}, которого нет.`,
        advice: "Назови существующий номер FR, NFR, UX или BR и изменение, в котором он записан.",
      };
    }),
  );
}

const listOfLines = new Intl.ListFormat("ru", { type: "conjunction" });

function findRepeatedNames(spec: Spec): Problem[] {
  const groups = Map.groupBy(scenariosOf(spec), ({ name }) => name);
  return [...groups].flatMap(([name, scenarios]) => {
    const last = scenarios.at(-1);
    if (!last || scenarios.length === 1) return [];
    const lines = listOfLines.format(scenarios.map(({ line }) => String(line)));
    return {
      file: last.file,
      line: last.line,
      message: `Название «${name}» стоит у нескольких сценариев, строки ${lines}.`,
      advice: "Дай сценариям разные названия.",
    };
  });
}

// Requirement: tooling/requirement-links / Ссылка требования на источник
// Requirement: tooling/requirement-links / Одинаковые названия сценариев
/** Проверяет источники требований и названия сценариев одной спецификации. */
export const checkSpec = (spec: Spec, numbers: Project["numbers"]): Problem[] => [
  ...spec.requirements.flatMap(checkSourceCount),
  ...spec.requirements.flatMap((requirement) => checkSources(requirement, numbers)),
  ...findRepeatedNames(spec),
];
