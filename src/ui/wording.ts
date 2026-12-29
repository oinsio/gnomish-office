import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { type Clock, Temporal } from "../shared/clock.ts";

/** Всё, что нужно, чтобы превратить сведения в текст для человека. */
export type Wording = {
  t: TFunction;
  language: string;
  clock: Clock;
};

export function useWording(clock: Clock): Wording {
  const { t, i18n } = useTranslation();
  return { t, language: i18n.language, clock };
}

/** Дата и время в виде, принятом для языка. */
export const describeMoment = (moment: Temporal.Instant, { language, clock }: Wording): string =>
  moment.toLocaleString(language, {
    timeZone: clock.timeZone(),
    dateStyle: "medium",
    timeStyle: "short",
  });

/** День в виде, принятом для языка. */
export const describeDay = (moment: Temporal.Instant, { language, clock }: Wording): string =>
  moment.toLocaleString(language, { timeZone: clock.timeZone(), dateStyle: "medium" });

/** Время без даты. Годится, только если понятно, какой это день. */
export const describeTime = (moment: Temporal.Instant, { language, clock }: Wording): string =>
  moment.toLocaleString(language, {
    timeZone: clock.timeZone(),
    hour: "2-digit",
    minute: "2-digit",
  });

/** Был ли этот момент сегодня. */
export function isToday(moment: Temporal.Instant, clock: Clock): boolean {
  const dayOf = (instant: Temporal.Instant) =>
    instant.toZonedDateTimeISO(clock.timeZone()).toPlainDate();
  return dayOf(moment).equals(dayOf(clock.now()));
}

/** По стольким знакам коммит узнают в Git. */
const shortCommitLength = 7;

/** Первые знаки коммита. По ним человек узнаёт его в Git. */
export const shortCommit = (commit: string) => commit.slice(0, shortCommitLength);

/** Коммит, из которого прочитан конвейер, и день этого коммита. */
export const describeCommit = (
  { commit, committedAt }: { commit: string; committedAt: string },
  wording: Wording,
): string =>
  wording.t("pipeline.commit", {
    commit: shortCommit(commit),
    date: describeDay(Temporal.Instant.from(committedAt), wording),
  });
