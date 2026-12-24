import { requirementNameIn, scenarioNameIn } from "../scenarios/feature-text.ts";
import { visibleText } from "../scenarios/visible-text.ts";
import type { Place, Report } from "./problem.ts";

/** Номер требования и изменение, в котором он записан. */
type Source = { id: string; change: string };

export type Scenario = Place & { name: string };

export type Requirement = Place & {
  name: string;
  /** Изменение удаляет это требование. */
  isRemoved: boolean;
  /** Строки `**Implements**`. Верное требование имеет ровно одну. */
  sourceLines: (Place & { sources: Source[] })[];
  scenarios: Scenario[];
};

export type Spec = {
  file: string;
  capability: string;
  requirements: Requirement[];
  /** Названия, которые требования получат, когда изменение уйдёт в архив. */
  newNames: string[];
};

const sourceStart = "**Implements**";
/** Например: `**Implements**: FR1, BR1 of show-stop-reason; FR2 of explain-failures` */
const sourceLine = /^\*\*Implements\*\*: (.+)$/;
/** Например: `FR1, BR1 of show-stop-reason` */
const sourceGroup = /^([A-Z][A-Z0-9-]*(?:, [A-Z][A-Z0-9-]*)*) of ([a-z0-9-]+)$/;
/** Например: `- TO: ### Requirement: Тихий запуск`, название может стоять в обратных кавычках. */
const newName = /^- TO: `?### Requirement: (.+?)`?\s*$/;

/** Номера из строки об источнике. Если её не понять, источников нет. */
function readSources(line: string): Source[] {
  const groups = line.trimEnd().match(sourceLine)?.[1]?.split("; ") ?? [];
  const sources = groups.map((group) => {
    const [, ids, change] = group.match(sourceGroup) ?? [];
    return ids && change ? ids.split(", ").map((id) => ({ id, change })) : [];
  });
  return sources.every((group) => group.length > 0) ? sources.flat() : [];
}

function readSourceLine(place: Place, line: string, name: string, report: Report) {
  const sources = readSources(line);
  if (sources.length === 0) {
    report({
      ...place,
      message: `У требования «${name}» не понимаю строку «${line.trim()}».`,
      advice: "Назови номер и изменение: `**Implements**: FR1 of launch-app`",
    });
  }
  return { ...place, sources };
}

/** Читает требования, сценарии и строки об источниках одной спецификации. */
export function readSpec(file: string, capability: string, text: string, report: Report): Spec {
  const lines = visibleText(text).split("\n");
  const requirements: Requirement[] = [];
  let isRemoved = false;
  for (const [index, line] of lines.entries()) {
    const place = { file, line: index + 1 };
    if (line.startsWith("## ")) isRemoved = line.startsWith("## REMOVED ");

    const name = requirementNameIn(line);
    if (name) requirements.push({ ...place, name, isRemoved, sourceLines: [], scenarios: [] });

    const requirement = requirements.at(-1);
    const scenario = scenarioNameIn(line);
    if (scenario) requirement?.scenarios.push({ ...place, name: scenario });
    if (requirement && line.startsWith(sourceStart)) {
      requirement.sourceLines.push(readSourceLine(place, line, requirement.name, report));
    }
  }
  const newNames = lines.flatMap((line) => line.match(newName)?.[1] ?? []);
  return { file, capability, requirements, newNames };
}

/** Сценарии, которые действуют. Сценарии удаляемых требований сюда не входят. */
export const scenariosOf = (spec: Spec): Scenario[] =>
  spec.requirements.filter(({ isRemoved }) => !isRemoved).flatMap(({ scenarios }) => scenarios);
