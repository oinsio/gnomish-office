import type { Clock, Temporal } from "../../shared/clock.ts";

const openPeriod = { seconds: 60 };
const usualPeriod = { minutes: 5 };
/** Потолок на все фабрики вместе: общий с фабрикой предел трекера нельзя тратить без счёта. */
const pauseBetweenScheduled = { seconds: 20 };

/** Клон и исполняемый файл одной строкой. Что внутри, расписание не знает. */
type PairKey = string;

type Pair = {
  /** Открыта ли фабрика с этим клоном хотя бы на одной странице. */
  isOpen: boolean;
  /** Конец прошлого запроса. Его нет, пока не кончился первый. */
  answeredAt?: Temporal.Instant;
  /** Фабрика взяла или отпустила задачу, а идущий запрос мог прочитать трекер раньше. */
  mustRepeat: boolean;
};

export type AskingSchedule = {
  /** Спрашивает ровно о названных парах, об открытых чаще. О новой паре спрашивает сразу. */
  follow: (pairsWithOpenness: ReadonlyMap<PairKey, boolean>) => void;
  /** Человек просит обновить. Если запрос уже идёт, человек получит его ответ. */
  askNow: (key: PairKey) => void;
  /** Фабрика взяла или отпустила задачу. */
  askAfterEvent: (key: PairKey) => void;
  /** Начатые запросы доходят до конца, а новых не будет. */
  stop: () => void;
};

const isBefore = (first: Temporal.Instant, second: Temporal.Instant) =>
  first.since(second).sign < 0;

const later = (first: Temporal.Instant, second: Temporal.Instant) =>
  isBefore(first, second) ? second : first;

/** Из пар, которых сейчас не спрашивают, та, чей срок раньше всех. */
function findNext(pairs: ReadonlyMap<PairKey, Pair>, asking: ReadonlySet<PairKey>) {
  let next: { key: PairKey; dueAt: Temporal.Instant } | undefined;
  for (const [key, { isOpen, answeredAt }] of pairs) {
    if (!answeredAt || asking.has(key)) continue;
    const dueAt = answeredAt.add(isOpen ? openPeriod : usualPeriod);
    if (!next || isBefore(dueAt, next.dueAt)) next = { key, dueAt };
  }
  return next;
}

// Requirement: observation/awaiting-tasks / Общий потолок запросов по расписанию
/** Вызывает `start` для пар, которым пришёл срок, но не чаще, чем позволяет потолок. */
function createQueue(
  pairs: ReadonlyMap<PairKey, Pair>,
  asking: ReadonlySet<PairKey>,
  clock: Clock,
  start: (key: PairKey) => void,
) {
  let allowedAt = clock.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Ждёт следующего срока. Вызывать нужно после каждого изменения пар. */
  function plan() {
    clearTimeout(timer);
    const next = findNext(pairs, asking);
    if (!next) return;
    const waitMs = later(next.dueAt, allowedAt).since(clock.now()).total("milliseconds");
    timer = setTimeout(
      () => {
        allowedAt = clock.now().add(pauseBetweenScheduled);
        start(next.key);
        plan();
      },
      Math.max(0, waitMs),
    );
  }
  return plan;
}

// Requirement: observation/awaiting-tasks / Как часто приложение спрашивает
/** Решает, когда спрашивать о задачах в ожидании. Об одной паре не спрашивает дважды одновременно. */
export function createAskingSchedule(
  ask: (key: PairKey) => Promise<void>,
  clock: Clock,
): AskingSchedule {
  const pairs = new Map<PairKey, Pair>();
  /** Идущие запросы. Пару могли уже забыть, а запрос о ней ещё не кончился. */
  const asking = new Set<PairKey>();
  const planNext = createQueue(pairs, asking, clock, (key) => void start(key));

  async function start(key: PairKey) {
    asking.add(key);
    await ask(key);
    asking.delete(key);
    const pair = pairs.get(key);
    if (!pair) return;
    const { mustRepeat } = pair;
    pairs.set(key, { ...pair, answeredAt: clock.now(), mustRepeat: false });
    if (mustRepeat) void start(key);
    planNext();
  }

  function askNow(key: PairKey) {
    if (pairs.has(key) && !asking.has(key)) void start(key);
  }

  function askAfterEvent(key: PairKey) {
    const pair = pairs.get(key);
    if (pair && asking.has(key)) pair.mustRepeat = true;
    else askNow(key);
  }

  function follow(pairsWithOpenness: ReadonlyMap<PairKey, boolean>) {
    for (const key of pairs.keys()) if (!pairsWithOpenness.has(key)) pairs.delete(key);
    for (const [key, isOpen] of pairsWithOpenness) {
      const known = pairs.get(key);
      pairs.set(key, { mustRepeat: false, ...known, isOpen });
      if (!known) askNow(key);
    }
    planNext();
  }

  return { follow, askNow, askAfterEvent, stop: () => follow(new Map()) };
}
