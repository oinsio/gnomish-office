import { type CheckKind, createCheck, type Stage } from "../../src/workshop/pipeline.ts";

/** Этап `implement` с проверками этих видов по порядку. */
export const stageWith = (kinds: readonly CheckKind[], changed: Partial<Stage> = {}): Stage => ({
  name: "implement",
  executor: { kind: "agent" },
  checks: kinds.map((kind) =>
    createCheck({
      kind,
      kindWord: kind,
      comment: null,
      command: null,
      givenName: null,
      isAdvisory: false,
    }),
  ),
  hasArbiter: false,
  hasCheckpoint: false,
  ...changed,
});
