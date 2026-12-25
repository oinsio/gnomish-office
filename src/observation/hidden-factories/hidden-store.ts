import { createChangeQueue } from "../application-file/change-queue.ts";
import type { HiddenRecord } from "../contract.ts";
import { type HidingAnswer, HidingOutcome, type HidingRefusal } from "../hiding-contract.ts";
import { createHiddenFile } from "./hidden-file.ts";
import { type Found, type HiddenFactories, hide, reveal } from "./hidden-list.ts";

/** Скрытое и путь к файлу с ним, если этот файл испорчен. */
export type HiddenReading = { hidden: HiddenFactories; brokenFile: string | null };

type Decide = (hidden: HiddenFactories) => HiddenFactories | HidingRefusal;

const accepted: HidingAnswer = { outcome: HidingOutcome.accepted };
const isRefusal = (result: HiddenFactories | HidingRefusal) => typeof result === "string";
/** Записи только добавляют или убирают, поэтому сравнить достаточно их число. */
const isUnchanged = (before: HiddenFactories, after: HiddenFactories) =>
  before.length === after.length;

/** Читает и меняет скрытое. Единственный источник правды о нём это файл приложения. */
export function createHiddenStore(path: string) {
  const file = createHiddenFile(path);
  const inTurn = createChangeQueue();

  async function read(): Promise<HiddenReading> {
    const hidden = await file.read();
    return { hidden: hidden ?? [], brokenFile: hidden ? null : path };
  }

  // Requirement: observation/hidden-factories / Скрытое остаётся скрытым
  // Requirement: observation/hidden-factories / Скрытое не удалось запомнить
  /** Меняет скрытое по его правилам и сохраняет итог. Испорченный файл не затирает. */
  async function change(decide: Decide): Promise<HidingAnswer> {
    const { hidden, brokenFile } = await read();
    if (brokenFile) return { outcome: HidingOutcome.fileBroken, file: brokenFile };
    const next = decide(hidden);
    if (isRefusal(next)) return { outcome: HidingOutcome.refused, reason: next };
    if (isUnchanged(hidden, next)) return accepted;
    try {
      await file.write(next);
      return accepted;
    } catch {
      // Причин много: нет прав, кончилось место, диск отключён. Человеку важно, какой файл не записан.
      return { outcome: HidingOutcome.notSaved, file: path };
    }
  }

  return {
    read,
    hide: (record: HiddenRecord, found: Found) =>
      inTurn(() => change((hidden) => hide(hidden, record, found))),
    reveal: (record: HiddenRecord) => inTurn(() => change((hidden) => reveal(hidden, record))),
  };
}
