import { readFileSync } from "node:fs";
import { readLinkComments } from "../requirement-links/link-comments.ts";
import { changesFolder, readSpecs } from "../scenarios/spec-files.ts";
import { type ChangedFile, type Choice, chooseCapabilities } from "./choose-capabilities.ts";
import { readImportGraph } from "./import-graph.ts";

/** Выбор не состоялся, и вот почему. */
export type FailedChoice = { kind: "failed"; reason: string };

/** Непонятный комментарий называет `npm run check:links`, а отбор его пропускает. */
const ignore = () => undefined;

const project = {
  readGraph: readImportGraph,
  capabilitiesMarkedIn: (path: string) =>
    readLinkComments(path, readFileSync(path, "utf8"), ignore)
      .filter(({ kind }) => kind === "Requirement")
      .map(({ capability }) => capability),
  capabilitiesOfChange: (change: string) =>
    readSpecs({ name: change, folder: `${changesFolder}/${change}/specs` }).map(
      ({ capability }) => capability,
    ),
};

// Requirement: tooling/check-layers / Отбор не удался
/** Выбирает возможности по правке. Любой сбой становится причиной, с которой выполняется всё. */
export function chooseByChange(readChanges: () => ChangedFile[]): Choice | FailedChoice {
  try {
    return chooseCapabilities(readChanges(), project);
  } catch (error) {
    return { kind: "failed", reason: (error as Error).message };
  }
}
