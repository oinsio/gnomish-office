import { readFileSync } from "node:fs";
import { markedCapabilities, readLinkComments } from "../requirement-links/link-comments.ts";
import { fullName, type Scenario } from "../scenarios/scenario-selection.ts";
import { readSpecFiles, readSpecifications } from "../scenarios/spec-files.ts";
import { type ChangedFile, type Choice, chooseCapabilities } from "./choose-capabilities.ts";
import { readImportGraph } from "./import-graph.ts";

/** Выбор по правке. Если он не состоялся, известна причина. */
export type ChoiceByChange = Choice | { kind: "failed"; reason: string };

/** Непонятный комментарий называет `npm run check:links`, а отбор его пропускает. */
const ignore = () => undefined;

const project = {
  readGraph: readImportGraph,
  capabilitiesMarkedIn: (path: string) =>
    markedCapabilities(readLinkComments(path, readFileSync(path, "utf8"), ignore)),
  capabilitiesOfChange: (change: string) =>
    readSpecifications(readSpecFiles())
      .specs.filter(({ source }) => source.name === change)
      .map(({ capability }) => capability),
};

// Requirement: tooling/check-layers / Отбор не удался
/** Выбирает возможности по правке. Любой сбой становится причиной, с которой выполняется всё. */
export function chooseByChange(readChanges: () => ChangedFile[]): ChoiceByChange {
  try {
    return chooseCapabilities(readChanges(), project);
  } catch (error) {
    return { kind: "failed", reason: (error as Error).message };
  }
}

/** Возможности, сценарии которых нужно выполнить. Если нужны все, списка нет. */
export function chosenCapabilities(choice: ChoiceByChange): string[] | undefined {
  switch (choice.kind) {
    case "some":
      return choice.capabilities;
    case "documentsOnly":
    case "noChanges":
      return [];
    case "all":
    case "failed":
      return undefined;
  }
}

/** Полные названия сценариев, которые нужно выполнить. Если нужны все, списка нет. */
export function chosenScenarios(choice: ChoiceByChange, runnable: Scenario[]) {
  const capabilities = chosenCapabilities(choice);
  return (
    capabilities &&
    runnable
      .filter(({ capability }) => capabilities.includes(capability))
      .map(({ capability, name }) => fullName(capability, name))
  );
}
