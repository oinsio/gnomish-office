import { readFileSync } from "node:fs";
import { markedCapabilities, readLinkComments } from "../requirement-links/link-comments.ts";
import { allScenarios, type NeededScenarios } from "../scenarios/chosen-scenarios.ts";
import { fullName, type Scenario } from "../scenarios/scenario-selection.ts";
import { listRunnable, readSpecFiles, readSpecifications } from "../scenarios/spec-files.ts";
import type { Edit } from "./changed-files.ts";
import { findNewOrChanged } from "./changed-scenarios.ts";
import { type Choice, type ChosenByEdit, chooseScenarios } from "./choose-scenarios.ts";
import { readSpecFilesAt } from "./commit-files.ts";
import { readImportGraph } from "./import-graph.ts";
import { findScenariosUsing } from "./step-code.ts";

/** Выбор по правке. Если он не состоялся, известна причина. */
export type ChoiceByChange = Choice | { kind: "failed"; reason: string };

/** Непонятный комментарий называет `npm run check:links`, а отбор его пропускает. */
const ignore = () => undefined;

const capabilitiesMarkedIn = (path: string) =>
  markedCapabilities(readLinkComments(path, readFileSync(path, "utf8"), ignore));

// Requirement: tooling/check-layers / Отбор не удался
/** Выбирает сценарии по правке. Любой сбой становится причиной, с которой выполняется всё. */
export function chooseByChange(readEdit: () => Edit): ChoiceByChange {
  try {
    const { since, files } = readEdit();
    const now = readSpecifications(readSpecFiles());
    return chooseScenarios(files, {
      runnable: listRunnable(now),
      readGraph: readImportGraph,
      capabilitiesMarkedIn,
      findUsing: (stepFiles) => findScenariosUsing(stepFiles, now),
      findNewOrChanged: () => findNewOrChanged(readSpecifications(readSpecFilesAt(since)), now),
    });
  } catch (error) {
    return { kind: "failed", reason: (error as Error).message };
  }
}

/** Первый сценарий каждой возможности. Обычно он описывает основной путь. */
const firstOfEach = (runnable: Scenario[]): string[] =>
  [...Map.groupBy(runnable, ({ capability }) => capability)].flatMap(([capability, [first]]) =>
    first ? fullName(capability, first.name) : [],
  );

/** Связанные сценарии, а если влияние файла неизвестно, то и по одному из каждой возможности. */
export const withSamples = ({ linked, unknown }: ChosenByEdit, runnable: Scenario[]): string[] =>
  unknown ? [...new Set([...linked, ...firstOfEach(runnable)])] : linked;

/** Сценарии, которые нужно выполнить при таком выборе. */
export function chosenScenarios(choice: ChoiceByChange, runnable: Scenario[]): NeededScenarios {
  switch (choice.kind) {
    case "some":
      return withSamples(choice, runnable);
    case "documentsOnly":
    case "noChanges":
      return [];
    case "failed":
      return allScenarios;
  }
}
