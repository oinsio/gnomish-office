import type { TFunction } from "i18next";
import {
  type Check,
  CheckKeeper,
  ExecutorKind,
  type Stage,
  type StageExecutor,
} from "../../workshop/pipeline.ts";

/** Проверка в списке. Названия нет, если фабрика ничего о ней не сказала, кроме незнакомого вида. */
export type ListedCheck = { id: string; name: string | undefined; marks: string[] };

export type ListedStage = {
  number: number;
  name: string;
  /** Исполнитель, арбитр и контрольная точка. */
  marks: string[];
  checks: ListedCheck[];
  noChecksText: string | undefined;
};

function describeExecutor(executor: StageExecutor, t: TFunction): string {
  switch (executor.kind) {
    case ExecutorKind.agent:
    case ExecutorKind.command:
      return t(`pipeline.executor.${executor.kind}`);
    case ExecutorKind.program:
      return t("pipeline.executor.program", { name: executor.name });
    case ExecutorKind.unknown:
      return t("pipeline.executor.unknown", { word: executor.word });
  }
}

/** Проверку без названия называем видом и именем, которое дала ей фабрика. */
function nameCheck({ label, kind, givenName }: Check, t: TFunction): string | undefined {
  if (label !== null) return label;
  const words = [kind && t(`pipeline.kind.${kind}`), givenName];
  return words.filter(Boolean).join(" ") || undefined;
}

// Requirement: ui/factory-pipeline / Проверка в списке
const listCheck = (check: Check, place: number, t: TFunction): ListedCheck => ({
  id: String(place),
  name: nameCheck(check, t),
  marks: [
    ...(check.keeper === CheckKeeper.judge ? [t("pipeline.judge")] : []),
    ...(check.kind === null ? [t("pipeline.unknownKind", { word: check.kindWord })] : []),
    ...(check.isAdvisory ? [t("pipeline.advisory")] : []),
  ],
});

// Requirement: ui/factory-pipeline / Этап в списке
export const listStage = (stage: Stage, place: number, t: TFunction): ListedStage => ({
  number: place + 1,
  name: stage.name,
  marks: [
    describeExecutor(stage.executor, t),
    ...(stage.hasArbiter ? [t("pipeline.arbiter")] : []),
    ...(stage.hasCheckpoint ? [t("pipeline.checkpoint")] : []),
  ],
  checks: stage.checks.map((check, index) => listCheck(check, index, t)),
  noChecksText: stage.checks.length === 0 ? t("pipeline.noChecks") : undefined,
});
