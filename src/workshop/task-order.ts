import { compareNames } from "../shared/alphabet.ts";

const isNumber = (text: string) => /^\d+$/.test(text);

/** Порядок задач по номеру. Номер не из цифр, например `PROJ-7`, идёт после чисел. */
export function byTaskNumber(
  { taskNumber: first }: { taskNumber: string },
  { taskNumber: second }: { taskNumber: string },
): number {
  if (isNumber(first) && isNumber(second)) return Number(first) - Number(second);
  if (isNumber(first)) return -1;
  if (isNumber(second)) return 1;
  return compareNames(first, second);
}
