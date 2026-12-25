import {
  AskingTrouble,
  type AwaitingKnowledge,
  type Factory,
  Knowledge,
} from "../../observation/contract.ts";
import { Temporal } from "../../shared/clock.ts";
import { describeFactory } from "../factory-names.ts";
import { describeMoment, describeTime, isToday, type Wording } from "../wording.ts";

// Requirement: ui/factory-overview / Число задач в ожидании
/** Число задач в ожидании для строки списка фабрик. */
export function describeShortCount(knowledge: AwaitingKnowledge, { t }: Wording): string {
  switch (knowledge.state) {
    case Knowledge.notYet:
      return t("awaiting.shortNotYet");
    case Knowledge.unknown:
      return t("awaiting.shortUnknown");
    case Knowledge.known:
      return t("awaiting.short", { number: knowledge.list.tasks.length });
    case Knowledge.outdated:
      return t("awaiting.shortOutdated", { number: knowledge.list.tasks.length });
  }
}

/** Сколько задач ждёт человека, целым предложением. */
export function describeCount(knowledge: AwaitingKnowledge, { t }: Wording): string {
  switch (knowledge.state) {
    case Knowledge.notYet:
      return t("awaiting.notYet");
    case Knowledge.unknown:
      return t("awaiting.unknown");
    case Knowledge.known:
    case Knowledge.outdated:
      return t("awaiting.count", { count: knowledge.list.tasks.length });
  }
}

type Received = Extract<AwaitingKnowledge, { receivedAt: string }>;

// Requirement: ui/factory-overview / Когда получены сведения о задачах
/** Когда получены сведения и не устарели ли они. У вчерашних кроме времени названа дата. */
export function describeReceipt({ state, receivedAt }: Received, wording: Wording): string {
  const { t, clock } = wording;
  const moment = Temporal.Instant.from(receivedAt);
  const isOutdated = state === Knowledge.outdated;
  if (isToday(moment, clock)) {
    const time = describeTime(moment, wording);
    return isOutdated ? t("awaiting.outdated", { time }) : t("awaiting.received", { time });
  }
  const time = describeMoment(moment, wording);
  return isOutdated
    ? t("awaiting.outdatedEarlier", { time })
    : t("awaiting.receivedEarlier", { time });
}

/** Почему узнать задачи не удалось. */
export function describeTrouble(
  trouble: AskingTrouble,
  factory: Factory,
  { t }: Pick<Wording, "t">,
): string {
  const name = describeFactory(factory);
  switch (trouble.reason) {
    case AskingTrouble.noClones:
      return t("awaiting.trouble.noClones", { project: factory.project });
    case AskingTrouble.cloneNotChosen:
      return t("awaiting.trouble.cloneNotChosen", { name });
    case AskingTrouble.executableMissing:
      return t("awaiting.trouble.executableMissing", { name, path: trouble.path });
    case AskingTrouble.executableNotRunnable:
      return t("awaiting.trouble.executableNotRunnable", { path: trouble.path });
    case AskingTrouble.failed:
      return t("awaiting.trouble.failed", { name });
    case AskingTrouble.silent:
      return t("awaiting.trouble.silent", { name });
    case AskingTrouble.unfamiliarFormat:
      return t("awaiting.trouble.unfamiliarFormat", { name, version: trouble.version });
    case AskingTrouble.unclear:
      return t("awaiting.trouble.unclear", { name });
  }
}
