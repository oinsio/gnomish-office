import type { TFunction } from "i18next";
import {
  BranchOrigin,
  DocumentsTrouble,
  DocumentTrouble,
} from "../../observation/documents-contract.ts";
import { composeJourney } from "../../workshop/task-journey.ts";
import type { Decision, TaskRecord } from "../../workshop/task-record.ts";
import { describeJourney, type JourneySection, type JourneyWording } from "./journey-section.ts";
import type { KnownDocuments } from "./known-documents.ts";
import { describeStop, type StopSection } from "./stop-section.ts";
import { listLines, onlyWritten, type TextLine } from "./text-lines.ts";

type ShownDecision = { id: string; text: string; origin: string };

export type TaskDocumentsModel = {
  /** Откуда взяты сведения и почему их нет. */
  notes: TextLine[];
  stop: StopSection | undefined;
  description: { title: string; text: string } | undefined;
  decisions: { title: string; list: ShownDecision[] } | undefined;
  journey: JourneySection | undefined;
};

type AnyTrouble = KnownDocuments["troubles"][number];

function describeTrouble(trouble: AnyTrouble, t: TFunction): string {
  switch (trouble.reason) {
    case DocumentTrouble.brokenDocument:
      return t("taskCard.trouble.brokenDocument", { document: trouble.document });
    case DocumentTrouble.unfamiliarFormat: {
      const { document, version } = trouble;
      return version === null
        ? t("taskCard.trouble.unnamedFormat", { document })
        : t("taskCard.trouble.unfamiliarFormat", { document, version });
    }
    case DocumentsTrouble.gitFailed:
      return trouble.message || t("taskCard.trouble.gitFailed");
    default:
      return t(`taskCard.trouble.${trouble.reason}`);
  }
}

// Requirement: ui/task-card / Сведений из документов нет
// Requirement: ui/task-card / Пока документы читаются
// Requirement: ui/task-card / Сведения из копии ветки с сервера
function describeReading(known: KnownDocuments, { t, tellTime }: JourneyWording): TextLine[] {
  const { isReading, troubles, branch } = known;
  return listLines([
    ...(isReading ? [t("taskCard.reading")] : []),
    ...troubles.map((trouble) => t("taskCard.notRead", { reason: describeTrouble(trouble, t) })),
    ...(branch?.origin === BranchOrigin.serverCopy
      ? [t("taskCard.serverCopy", { time: tellTime(branch.committedAt) })]
      : []),
  ]);
}

const listDecision = (
  { text, author, stage, madeAt }: Decision,
  place: number,
  { t, tellTime }: JourneyWording,
): ShownDecision => ({
  id: String(place),
  text,
  origin: onlyWritten([
    author,
    stage && t("taskCard.decisionStage", { stage }),
    madeAt && tellTime(madeAt),
  ]).join(", "),
});

// Requirement: ui/task-card / Описание и решения
// Requirement: ui/task-card / Тексты задачи показаны обычным текстом
const describeRecord = ({ body, decisions }: TaskRecord, wording: JourneyWording) => ({
  description: {
    title: wording.t("taskCard.description"),
    text: body.trim() ? body : wording.t("taskCard.noDescription"),
  },
  decisions: decisions.length
    ? {
        title: wording.t("taskCard.decisions"),
        list: decisions.map((decision, place) => listDecision(decision, place, wording)),
      }
    : undefined,
});

/** Разделы карточки, сведения для которых записаны в ветке задачи. */
export function describeDocuments(
  known: KnownDocuments,
  isAwaitingHuman: boolean,
  wording: JourneyWording,
): TaskDocumentsModel {
  const { record, attempts } = known;
  const { t, pipeline } = wording;
  const { visits, stopReport } = composeJourney({
    attempts: attempts?.list ?? [],
    pipeline,
    isAwaitingHuman,
    outcome: record?.outcome,
  });
  return {
    notes: describeReading(known, wording),
    stop: stopReport && describeStop(stopReport, t),
    description: undefined,
    decisions: undefined,
    ...(record && describeRecord(record, wording)),
    journey: attempts && describeJourney(visits, attempts.isPartial, wording),
  };
}
