import { fullName } from "../scenarios/scenario-selection.ts";
import type { Change } from "./project.ts";
import { type Spec, scenariosOf } from "./spec.ts";

/** Полные названия всего, на что могут ссылаться код, тесты и список исключений. */
export type Catalog = {
  scenarios: ReadonlySet<string>;
  /** Сценарии, которые больше не ждут своей задачи. */
  ready: ReadonlySet<string>;
  requirements: ReadonlySet<string>;
};

const scenarioNames = (spec: Spec) =>
  scenariosOf(spec).map(({ name }) => fullName(spec.capability, name));

/** Пока изменение в работе, верны и прежнее, и новое название требования. */
const requirementNames = ({ capability, requirements, newNames }: Spec) =>
  [...requirements.map(({ name }) => name), ...newNames].map((name) => fullName(capability, name));

export function createCatalog(readySpecs: Spec[], changes: Change[]): Catalog {
  const changed = changes.flatMap(({ specs }) => specs);
  const waiting = new Set(changes.flatMap((change) => change.waiting));
  const all = [...readySpecs, ...changed];
  return {
    scenarios: new Set(all.flatMap(scenarioNames)),
    ready: new Set([
      ...readySpecs.flatMap(scenarioNames),
      ...changed.flatMap(scenarioNames).filter((name) => !waiting.has(name)),
    ]),
    requirements: new Set(all.flatMap(requirementNames)),
  };
}
