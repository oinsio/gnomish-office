import type { TFunction } from "i18next";
import {
  type Arbiter,
  type Check,
  CheckKeeper,
  ExecutorKind,
  type Judgement,
  type Stage,
  type StageExecutor,
} from "../../workshop/pipeline.ts";

/** Одна строка из известных частей. Чего автор конвейера не назвал, того в ней нет. */
const join = (parts: readonly (string | number | null)[]) => parts.filter(Boolean).join(", ");

function describeExecutor(executor: StageExecutor, t: TFunction): string {
  switch (executor.kind) {
    case ExecutorKind.agent: {
      const { name, model } = executor;
      return join([
        name ? t("stageWindow.executor.namedAgent", { name }) : t("stageWindow.executor.agent"),
        model ? t("stageWindow.executor.model", { model }) : t("stageWindow.executor.noModel"),
      ]);
    }
    case ExecutorKind.command:
      return t("stageWindow.executor.command");
    case ExecutorKind.program:
      return t("stageWindow.executor.program", { name: executor.name });
    case ExecutorKind.unknown:
      return t("stageWindow.executor.unknown", { word: executor.word });
  }
}

// Requirement: ui/stage-window / Строка об исполнителе
export const describeWorker = ({ executor, attemptLimit }: Stage, t: TFunction): string =>
  join([
    describeExecutor(executor, t),
    attemptLimit && t("stageWindow.attempts", { count: attemptLimit }),
  ]);

/** Строка пуста, если об арбитре не сказано ничего. */
export const describeArbiter = ({ executor, decisionLimit }: Arbiter, t: TFunction): string =>
  join([
    executor && describeExecutor(executor, t),
    decisionLimit && t("stageWindow.decisions", { count: decisionLimit }),
  ]);

export const describeJudgement = ({ executor, votes }: Judgement, t: TFunction): string =>
  join([executor && describeExecutor(executor, t), votes && t("stageWindow.votes", { votes })]);

// Requirement: ui/stage-window / Строка о контроле качества
export function describeQualityControl(checks: readonly Check[], t: TFunction): string {
  if (checks.length === 0) return t("stageWindow.noChecksLine");
  const countKeptBy = (keeper: Check["keeper"]) =>
    checks.filter((check) => check.keeper === keeper).length;
  const kittens = countKeptBy(CheckKeeper.kitten);
  const judges = countKeptBy(CheckKeeper.judge);
  const unknown = countKeptBy(null);
  return join([
    t("stageWindow.checkCount", { checks: checks.length }),
    kittens ? t("stageWindow.kittenCount", { checks: kittens }) : null,
    judges ? t("stageWindow.judgeCount", { checks: judges }) : null,
    unknown ? t("stageWindow.unknownCount", { checks: unknown }) : null,
  ]);
}
