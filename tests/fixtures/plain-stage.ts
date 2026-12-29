import {
  type Arbiter,
  type Check,
  createCheck,
  type DescribedCheck,
  type Stage,
  type StageExecutor,
} from "../../src/workshop/pipeline.ts";

/** Агент, у которого автор конвейера не назвал ни имени, ни модели. */
const namelessAgent: StageExecutor = { kind: "agent", name: null, model: null };

/** Арбитр, о котором автор конвейера ничего не сказал. */
export const plainArbiter = (changed: Partial<Arbiter> = {}): Arbiter => ({
  executor: null,
  decisionLimit: null,
  rulesPath: null,
  settings: [],
  ...changed,
});

/** Проверка командой, о которой ничего не сказано, кроме названного. */
export const plainCheck = (changed: Partial<DescribedCheck> = {}): Check =>
  createCheck({
    kind: "command",
    kindWord: "command",
    comment: null,
    command: null,
    givenName: null,
    isAdvisory: false,
    judgement: null,
    settings: [],
    ...changed,
  });

/** Этап, о котором ничего не сказано, кроме названного. */
export const plainStage = (name: string, changed: Partial<Stage> = {}): Stage => ({
  name,
  purpose: null,
  executor: namelessAgent,
  executorSettings: [],
  attemptLimit: null,
  instructionsPath: null,
  checks: [],
  arbiter: null,
  hasCheckpoint: false,
  settings: [],
  ...changed,
});
