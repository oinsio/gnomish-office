import type { TFunction } from "i18next";
import type { Pipeline } from "../../workshop/pipeline.ts";
import type { JourneyAttempt, StageVisit } from "../../workshop/task-journey.ts";
import { CheckOutcome } from "../../workshop/task-observation.ts";
import { AttemptResult } from "../../workshop/task-record.ts";
import { nameStage } from "./stage-name.ts";
import { listLines, onlyWritten, type TextLine } from "./text-lines.ts";

type ShownCheck = { id: string; text: string; notes: TextLine[] };
type ShownAttempt = { id: string; text: string; checks: ShownCheck[] };
type ShownVisit = { id: string; stage: string; attempts: ShownAttempt[] };

export type JourneySection = {
  title: string;
  /** Слова о том, что часть пути не прочитана или попыток нет. */
  notes: TextLine[];
  visits: ShownVisit[];
};

export type JourneyWording = {
  t: TFunction;
  pipeline: Pipeline;
  /** Время в виде для человека. */
  tellTime: (moment: string) => string;
};

const isKnownResult = (result: string): result is AttemptResult => result in AttemptResult;

function describeAttempt({ attempt, result, startedAt }: JourneyAttempt, wording: JourneyWording) {
  const { t, tellTime } = wording;
  const named = isKnownResult(result) ? t(`taskCard.attemptResult.${result}`) : result;
  return startedAt === null
    ? t("taskCard.recordedAttempt", { attempt, result: named })
    : t("taskCard.startedAttempt", { attempt, result: named, time: tellTime(startedAt) });
}

// Requirement: ui/task-card / Проверки и замечания в пути
function listCheck(
  { label, outcome, outcomeWord, findings, reason, details }: JourneyAttempt["checks"][number],
  place: number,
  t: TFunction,
): ShownCheck {
  const named =
    outcome === CheckOutcome.unknown ? outcomeWord : t(`taskCard.checkOutcome.${outcome}`);
  const found = findings.flatMap((finding) => [finding.text, finding.place, finding.details]);
  return {
    id: String(place),
    text: `${label}: ${named}`,
    notes: listLines(onlyWritten([...found, reason, details])),
  };
}

const listAttempt = (
  attempt: JourneyAttempt,
  place: number,
  wording: JourneyWording,
): ShownAttempt => ({
  id: String(place),
  text: describeAttempt(attempt, wording),
  checks: attempt.checks.map((check, index) => listCheck(check, index, wording.t)),
});

// Requirement: ui/task-card / Путь задачи в карточке
export function describeJourney(
  visits: readonly StageVisit[],
  isPartial: boolean,
  wording: JourneyWording,
): JourneySection {
  const { t, pipeline } = wording;
  return {
    title: t("taskCard.journey"),
    notes: listLines([
      ...(isPartial ? [t("taskCard.partialJourney")] : []),
      ...(visits.length ? [] : [t("taskCard.noAttempts")]),
    ]),
    visits: visits.map(({ stage, attempts }, place) => ({
      id: String(place),
      stage: nameStage(stage, pipeline),
      attempts: attempts.map((attempt, index) => listAttempt(attempt, index, wording)),
    })),
  };
}
