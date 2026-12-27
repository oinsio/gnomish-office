const hourMs = 3_600_000;

/** Проверка, о которой фабрика пишет в двух журналах. */
export type WrittenWork = { taskId: string; stage: string; attempt: number };

/** Работа над задачей в этой попытке. Без слов о попытке речь идёт о попытке 0. */
export const inAttempt = (work: Omit<WrittenWork, "attempt">, attempt = "0"): WrittenWork => ({
  ...work,
  attempt: Number(attempt),
});

const keyOf = ({ taskId, stage, attempt }: WrittenWork) => `${taskId} ${stage} ${attempt}`;

/** Время записей в журналах фабрик. Обе записи об одной проверке фабрика делает одновременно. */
export function createJournalTimes() {
  // Каждая следующая строка записана на секунду позже прежней, как у настоящей фабрики.
  let lastTimeMs = Date.now() - hourMs;
  /** Проверки, которые закончились в текстовом журнале, а в журнале ещё нет. */
  const finished = new Map<string, Date[]>();

  function next() {
    lastTimeMs += 1000;
    return new Date(lastTimeMs);
  }

  function finishCheck(work: WrittenWork): Date {
    const time = next();
    finished.set(keyOf(work), [...(finished.get(keyOf(work)) ?? []), time]);
    return time;
  }

  const ofFinishedCheck = (work: WrittenWork): Date => finished.get(keyOf(work))?.shift() ?? next();

  return { next, last: () => new Date(lastTimeMs), finishCheck, ofFinishedCheck };
}

export type JournalTimes = ReturnType<typeof createJournalTimes>;
