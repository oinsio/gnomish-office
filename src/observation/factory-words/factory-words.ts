import { StopReason } from "../../workshop/awaiting-task.ts";

/** Слова фабрики о том, почему задача ждёт человека. */
const stopReasonByWord = new Map<unknown, StopReason>([
  ["escalation", StopReason.escalation],
  ["checkpoint", StopReason.checkpoint],
  ["infra", StopReason.infra],
]);

/** `null`, если слова нет или оно незнакомо. */
export const stopReasonNamed = (word: unknown): StopReason | null =>
  stopReasonByWord.get(word) ?? null;

/** Слова фабрики о том, обязательна ли проверка. */
export const SeverityWord = { advisory: "advisory", blocking: "blocking" } as const;

/** Слова фабрики о видах проверки. */
export const CheckWord = {
  judge: "judge",
  command: "command",
  builtin: "builtin",
  external: "external",
} as const;

const numberSign = "#";

/** Номер стоит после последнего знака `#`: `github:anna/bakery#155`. Без номера годится весь идентификатор. */
export const taskNumberIn = (id: string) => id.slice(id.lastIndexOf(numberSign) + 1) || id;
