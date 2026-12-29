import type { TFunction } from "i18next";
import { Knowledge } from "../../observation/contract.ts";
import {
  BranchOrigin,
  DocumentsTrouble,
  DocumentTrouble,
} from "../../observation/documents-contract.ts";
import { composeJourney } from "../../workshop/task-journey.ts";
import type { Decision, TaskRecord } from "../../workshop/task-record.ts";
import type { CardWording } from "./card-wording.ts";
import { describeJourney, type JourneySection } from "./journey-section.ts";
import type { KnownDocuments } from "./known-documents.ts";
import { describeStop, type StopSection } from "./stop-section.ts";
import { listLines, onlyWritten, type TextLine } from "./text-lines.ts";

type ShownDecision = { id: string; text: string; origin: string };
type DescriptionSection = { title: string; text: string };
type DecisionsSection = { title: string; list: ShownDecision[] };

export type TaskDocumentsModel = {
  /** Откуда взяты сведения и почему их нет. */
  notes: TextLine[];
  stop: StopSection | undefined;
  description: DescriptionSection | undefined;
  decisions: DecisionsSection | undefined;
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
function describeReading(known: KnownDocuments, { t, tellTime }: CardWording): TextLine[] {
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
  { t, tellTime }: CardWording,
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
const describeBody = ({ body }: TaskRecord, t: TFunction): DescriptionSection => ({
  title: t("taskCard.description"),
  text: body.trim() ? body : t("taskCard.noDescription"),
});

/** Раздела нет, если решений к задаче не записано. */
function describeDecisions(
  { decisions }: TaskRecord,
  wording: CardWording,
): DecisionsSection | undefined {
  if (decisions.length === 0) return undefined;
  return {
    title: wording.t("taskCard.decisions"),
    list: decisions.map((decision, place) => listDecision(decision, place, wording)),
  };
}

/** Разделы карточки, сведения для которых записаны в ветке задачи. */
export function describeDocuments(
  known: KnownDocuments,
  isAwaitingHuman: boolean,
  wording: CardWording,
): TaskDocumentsModel {
  const { record, attempts } = known;
  const runs = known.runs?.state === Knowledge.known ? known.runs.list : [];
  const { t, pipeline } = wording;
  const { visits, stopReport } = composeJourney({
    attempts: attempts?.list ?? [],
    runs: runs.map(({ startedAt, law }) => ({
      startedAt,
      lawCommit: law.state === Knowledge.known ? law.commit : null,
    })),
    pipeline,
    isAwaitingHuman,
    outcome: record?.outcome,
  });
  return {
    notes: describeReading(known, wording),
    stop: stopReport && describeStop(stopReport, t),
    description: record && describeBody(record, t),
    decisions: record && describeDecisions(record, wording),
    journey:
      attempts &&
      describeJourney(visits, { isPartial: attempts.isPartial, runs: known.runs }, wording),
  };
}
