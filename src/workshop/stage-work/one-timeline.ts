import type { Temporal } from "../../shared/clock.ts";
import {
  Happening,
  type ObservedCheck,
  type TaskObservation,
  type TimedObservation,
  type ZonelessObservation,
} from "../task-observation.ts";

/** Любой часовой пояс отличается от всемирного времени на целое число четвертей часа. */
const quarterMs = 900_000;
/** Записи двух журналов об одном событии расходятся меньше чем на это время. */
const sameEventMs = 1000;

/** Наблюдение и его время в миллисекундах. У времени без пояса это миллисекунды по местным часам. */
type Clocked<Observation> = { observation: Observation; ms: number };

const isTimed = (observation: TaskObservation): observation is TimedObservation =>
  "at" in observation;

const localMs = (time: Temporal.PlainDateTime) => time.toZonedDateTime("UTC").epochMilliseconds;

const byTime = (first: Clocked<unknown>, second: Clocked<unknown>) => first.ms - second.ms;

/** Наблюдение без времени стоит сразу после того, которое пришло перед ним. */
function clockZoneless(observations: readonly ZonelessObservation[]) {
  let latest = 0;
  return observations
    .map((observation) => {
      if (observation.localTime) latest = localMs(observation.localTime);
      return { observation, ms: latest };
    })
    .sort(byTime);
}

/** О разном эти наблюдения или, возможно, об одном и том же. Время здесь не сравнивается. */
function mayBeSame(zoneless: ZonelessObservation, timed: TimedObservation): boolean {
  const isAlike =
    zoneless.kind === timed.kind ||
    // Круг с вопросом журнал записывает как обычный законченный круг.
    (zoneless.kind === Happening.questionAsked && timed.kind === Happening.workRoundFinished);
  return (
    isAlike &&
    zoneless.localTime !== null &&
    zoneless.stage === timed.stage &&
    zoneless.attempt === timed.attempt
  );
}

/**
 * На сколько местное время впереди всемирного. Это разница, при которой совпадает больше всего
 * записей двух журналов. `undefined`, если общих записей нет.
 */
function findShift(
  zoneless: readonly Clocked<ZonelessObservation>[],
  timed: readonly Clocked<TimedObservation>[],
): number | undefined {
  const matches = new Map<number, number>();
  for (const { observation, ms } of timed) {
    for (const local of zoneless.filter((other) => mayBeSame(other.observation, observation))) {
      const shift = Math.round((local.ms - ms) / quarterMs) * quarterMs;
      if (Math.abs(local.ms - ms - shift) < sameEventMs) {
        matches.set(shift, (matches.get(shift) ?? 0) + 1);
      }
    }
  }
  const [best] = [...matches].sort(([, first], [, second]) => second - first);
  return best?.[0];
}

type FinishedCheck = TaskObservation & ObservedCheck;
const isFinishedCheck = (observation: TaskObservation): observation is FinishedCheck =>
  observation.kind === Happening.checkFinished;

/**
 * Дополняет проверки текстового журнала порядковыми номерами из записей журнала. Возвращает и
 * записи журнала, которым в текстовом журнале ничего не нашлось.
 */
function mergeChecks(
  zoneless: readonly Clocked<ZonelessObservation>[],
  timed: readonly Clocked<TimedObservation>[],
): Clocked<TaskObservation>[] {
  const left = [...timed];
  const merged = zoneless.map(({ observation, ms }) => {
    if (!isFinishedCheck(observation)) return { observation, ms };
    const index = left.findIndex(
      (other) => Math.abs(other.ms - ms) < sameEventMs && mayBeSame(observation, other.observation),
    );
    const [same] = index < 0 ? [] : left.splice(index, 1);
    if (!same || !isFinishedCheck(same.observation)) return { observation, ms };
    return { observation: { ...observation, checkIndex: same.observation.checkIndex }, ms };
  });
  return [...merged, ...left];
}

const withoutRepeats = (observations: readonly TaskObservation[]) => [
  ...new Map(
    observations.map((observation) => [JSON.stringify(observation), observation]),
  ).values(),
];

/**
 * Наблюдения двух журналов в том порядке, в каком всё происходило. Проверка, записанная в обоих,
 * стоит в нём один раз. Пока общих записей нет, часы журналов не сравнить, и записи с точным
 * временем идут последними.
 */
export function joinTimeline(observations: readonly TaskObservation[]): TaskObservation[] {
  const seen = withoutRepeats(observations);
  const timed = seen
    .filter(isTimed)
    .map((observation) => ({ observation, ms: observation.at.epochMilliseconds }))
    .sort(byTime);
  const zoneless = clockZoneless(
    seen.filter((observation): observation is ZonelessObservation => !isTimed(observation)),
  );
  const shift = findShift(zoneless, timed);
  const joined =
    shift === undefined
      ? [...zoneless, ...timed]
      : mergeChecks(
          zoneless.map(({ observation, ms }) => ({ observation, ms: ms - shift })),
          timed,
        ).sort(byTime);
  return joined.map(({ observation }) => observation);
}
