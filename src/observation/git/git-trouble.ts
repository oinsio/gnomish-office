/** Вместо ответа пришла причина отказа. */
export const isTrouble = <Result>(result: Result): result is Extract<Result, { reason: string }> =>
  typeof result === "object" && result !== null && "reason" in result;
