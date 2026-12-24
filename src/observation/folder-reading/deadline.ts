export const late = Symbol("late");

/** Сколько ждать диск. Если он молчит дольше, папка считается не отвечающей. */
export const silenceLimitMs = 1000;

/** Ждёт ответа не дольше `milliseconds`. Диск может не ответить никогда, а отменить чтение нельзя. */
export async function within<Answer>(
  milliseconds: number,
  answer: Promise<Answer>,
): Promise<Answer | typeof late> {
  const { promise: deadline, resolve } = Promise.withResolvers<typeof late>();
  const timer = setTimeout(() => resolve(late), milliseconds);
  try {
    return await Promise.race([answer, deadline]);
  } finally {
    clearTimeout(timer);
  }
}
