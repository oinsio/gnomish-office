import type { TFunction } from "i18next";
import { ConsultVerdict } from "../../workshop/task-observation.ts";
import {
  type Consult,
  type ExecutorVersion,
  StopKind,
  type StopReport,
} from "../../workshop/task-record.ts";
import { listLines, onlyWritten, type TextLine } from "./text-lines.ts";

/** Служебный текст ошибки. Кнопки нет, если в нём одна строка. */
type ErrorText = { firstLine: string; whole: string; button: string | undefined };

export type StopSection = { title: string; lines: TextLine[]; error: ErrorText | undefined };

type StopTexts = { lines: string[]; error?: ErrorText | undefined };

const lineBreak = /\r?\n/;

// Requirement: ui/task-card / Служебный текст ошибки
function shortenError(whole: string, t: TFunction): ErrorText | undefined {
  const [firstLine = "", ...others] = whole.trim().split(lineBreak);
  if (!firstLine) return undefined;
  return { firstLine, whole, button: others.length ? t("taskCard.details") : undefined };
}

const describeConsult = ({ verdict, reason }: Consult, t: TFunction): string[] =>
  verdict === ConsultVerdict.decided
    ? []
    : [t(`taskCard.consult.${verdict}`, { reason: reason ?? "" })];

// Requirement: ui/task-card / Вопрос гнома
function describeQuestion(
  { question, options, consults }: Extract<StopReport, { kind: typeof StopKind.decisionNeeded }>,
  t: TFunction,
): string[] {
  const numbered = options.map((option, place) => `${place + 1}. ${option}`);
  return [
    question,
    ...(numbered.length ? [t("taskCard.options"), ...numbered] : []),
    ...consults.flatMap((consult) => describeConsult(consult, t)),
  ];
}

const describeVersion = ({ executor, recorded, current }: ExecutorVersion, t: TFunction) =>
  t("taskCard.executorVersion", { executor, recorded, current });

// Requirement: ui/task-card / Первая строка о виде остановки
// Requirement: ui/task-card / Сбой в карточке
function describeReport(report: StopReport, t: TFunction): StopTexts {
  switch (report.kind) {
    case StopKind.decisionNeeded:
      return { lines: [t("taskCard.stop.decisionNeeded"), ...describeQuestion(report, t)] };
    case StopKind.attemptsExhausted:
      return { lines: [t("taskCard.stop.attemptsExhausted", { limit: report.limit })] };
    case StopKind.budgetExhausted:
      return { lines: [t("taskCard.stop.budgetExhausted", { bound: report.bound })] };
    case StopKind.cannotVerify: {
      const { check, reason, details } = report;
      const checkLine = t("taskCard.failedCheck", { check });
      return {
        lines: onlyWritten([t("taskCard.stop.cannotVerify"), checkLine, reason, details]),
      };
    }
    case StopKind.cannotExecute:
      return { lines: [t("taskCard.stop.cannotExecute")], error: shortenError(report.cause, t) };
    case StopKind.pipelineMismatch: {
      const { staleStage, executorVersion } = report;
      return {
        lines: onlyWritten([
          t("taskCard.stop.pipelineMismatch"),
          staleStage && t("taskCard.staleStage", { stage: staleStage }),
          executorVersion && describeVersion(executorVersion, t),
        ]),
      };
    }
    case StopKind.awaitingApproval:
      return { lines: [t("taskCard.stop.awaitingApproval", { stage: report.stage })] };
    case StopKind.aborted: {
      const { round, cause } = report;
      const roundLine = round && t("taskCard.round", { round });
      return {
        lines: onlyWritten([t("taskCard.stop.aborted"), roundLine]),
        error: shortenError(cause, t),
      };
    }
    case StopKind.unknown:
      return { lines: [t("taskCard.stop.unknown", { word: report.word })] };
  }
}

// Requirement: ui/task-card / Чего ждёт фабрика
export function describeStop(report: StopReport, t: TFunction): StopSection {
  const { lines, error } = describeReport(report, t);
  return { title: t("taskCard.whatFactoryAwaits"), lines: listLines(lines), error };
}
