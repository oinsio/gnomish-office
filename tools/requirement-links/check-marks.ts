import { fullName } from "../scenarios/scenario-selection.ts";
import type { Catalog } from "./catalog.ts";
import type { Problem } from "./problem.ts";
import type { Project } from "./project.ts";
import { type Spec, scenariosOf } from "./spec.ts";

/**
 * Находит возможности, требования которых не помечены в коде. По этим пометкам проверка перед
 * коммитом выбирает сценарии, поэтому без них правка кода не запустила бы ни одного.
 */
export function checkMarks(specs: Spec[], { comments }: Project, catalog: Catalog): Problem[] {
  const marked = new Set(
    comments.filter(({ kind }) => kind === "Requirement").map(({ capability }) => capability),
  );
  const isReady = (spec: Spec) =>
    scenariosOf(spec).some(({ name }) => catalog.ready.has(fullName(spec.capability, name)));
  return specs
    .filter((spec) => !marked.has(spec.capability) && isReady(spec))
    .map(({ file, capability }) => ({
      file,
      line: 1,
      message: `У возможности ${capability} есть сценарии, а в коде нет ни одной пометки её требований.`,
      advice: `Поставь там, где поведение вызывается целиком, \`// Requirement: ${capability} / <название требования>\``,
    }));
}
