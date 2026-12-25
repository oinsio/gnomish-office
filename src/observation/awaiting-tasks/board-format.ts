import { z } from "zod";
import { StopReason } from "../../workshop/awaiting-task.ts";
import { AskingTrouble, type AwaitingList } from "../contract.ts";
import { parseJson } from "../folder-reading/json-text.ts";
import { RunEnd } from "../program-run/program-run.ts";
import type { BoardRun } from "./board-run.ts";

const knownVersion = 1;
const longestMessage = 500;
/** Больше задач в ожидании исполняемый файл не называет. */
const mostTasks = 100;

const versionSchema = z.object({ version: z.number() });

const boardSchema = z.object({
  awaitingHuman: z.array(
    z.object({ id: z.string(), title: z.string(), parkReason: z.unknown().optional() }),
  ),
});

/** Слова фабрики о том, почему задача ждёт человека. */
const stopReasonByWord = new Map<unknown, StopReason>([
  ["escalation", StopReason.escalation],
  ["checkpoint", StopReason.checkpoint],
  ["infra", StopReason.infra],
]);

const numberSign = "#";

/** Номер стоит после последнего знака `#`: `github:anna/bakery#155`. Без номера годится весь идентификатор. */
const taskNumberIn = (id: string) => id.slice(id.lastIndexOf(numberSign) + 1) || id;

const failed = (message: string): AskingTrouble => ({
  reason: AskingTrouble.failed,
  message: [...message.trim()].slice(0, longestMessage).join(""),
});

// Requirement: observation/awaiting-tasks / Причина остановки одна из трёх
// Requirement: observation/awaiting-tasks / Список может быть неполным
function translateOutput(output: string): AwaitingList | AskingTrouble {
  const content = parseJson(output);
  const format = versionSchema.safeParse(content).data;
  if (!format) return { reason: AskingTrouble.unclear };
  if (format.version !== knownVersion) {
    return { reason: AskingTrouble.unfamiliarFormat, version: String(format.version) };
  }
  const board = boardSchema.safeParse(content).data;
  if (!board) return { reason: AskingTrouble.unclear };
  return {
    tasks: board.awaitingHuman.map(({ id, title, parkReason }) => ({
      taskNumber: taskNumberIn(id),
      title,
      stopReason: stopReasonByWord.get(parkReason) ?? null,
    })),
    mayBeIncomplete: board.awaitingHuman.length >= mostTasks,
  };
}

/** Переводит ответ исполняемого файла версии 1 в задачи в ожидании или называет причину отказа. */
export function translateBoard(run: BoardRun, executable: string): AwaitingList | AskingTrouble {
  switch (run.end) {
    case RunEnd.exited:
      return run.code === 0 ? translateOutput(run.output) : failed(run.errors);
    case RunEnd.missing:
      return { reason: AskingTrouble.executableMissing, path: executable };
    case RunEnd.notStarted:
      return failed(run.message);
    case RunEnd.tooLong:
      return { reason: AskingTrouble.unclear };
  }
}
