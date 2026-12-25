import { late, silenceLimitMs, within } from "./deadline.ts";

type Reading<Answer> = { answer: Promise<Answer>; isSilent: boolean };

/**
 * Читает папку, но не ждёт дольше предела. Начатое чтение отменить нельзя, а одновременно система
 * ведёт их всего несколько. Поэтому папку, которая ещё не ответила, второй раз не читает.
 */
export function limitReading<Answer>(
  read: (path: string) => Promise<Answer>,
  limitMs = silenceLimitMs,
) {
  const unfinished = new Map<string, Reading<Answer>>();

  function start(path: string): Reading<Answer> {
    const reading = { answer: read(path), isSilent: false };
    const forget = () => unfinished.delete(path);
    unfinished.set(path, reading);
    reading.answer.then(forget, forget);
    return reading;
  }

  return async (path: string): Promise<Answer | typeof late> => {
    const reading = unfinished.get(path) ?? start(path);
    if (reading.isSilent) return late;
    const answer = await within(limitMs, reading.answer);
    reading.isSilent = answer === late;
    return answer;
  };
}

/** Пока диск молчит, отвечает последним прочитанным, а если прочитать не успели ни разу, `initial`. */
export function rememberReading<Answer>(
  read: (path: string) => Promise<Answer>,
  initial: Answer,
): (path: string) => Promise<Answer> {
  const readInTime = limitReading(read);
  const last = new Map<string, Answer>();
  return async (path) => {
    const answer = await readInTime(path);
    if (answer !== late) last.set(path, answer);
    return last.get(path) ?? initial;
  };
}
