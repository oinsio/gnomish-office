import type { CheckKind, Stage } from "../../src/workshop/pipeline.ts";
import { plainCheck, plainStage } from "./plain-stage.ts";

/** Этап `implement` с проверками этих видов по порядку. */
export const stageWith = (kinds: readonly CheckKind[], changed: Partial<Stage> = {}): Stage =>
  plainStage("implement", {
    checks: kinds.map((kind) => plainCheck({ kind, kindWord: kind })),
    ...changed,
  });
