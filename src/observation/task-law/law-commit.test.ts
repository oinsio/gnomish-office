import { describe, expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import { type BaseMove, decideLawCommit, type TaskBase, type TaskRunStart } from "./law-commit.ts";

const at = (time: string) => Temporal.Instant.from(`2026-12-28T${time}Z`);
const taken = "a".repeat(40);
const older = "b".repeat(40);
const fresh = "c".repeat(40);
const newest = "d".repeat(40);

const onBranch = (ref = "main"): TaskBase => ({ ref, kind: "branch", commit: taken });
const firstRun: TaskRunStart = { isResumed: false };
const resumed = (nextRecordAt: string | null): TaskRunStart => ({
  isResumed: true,
  nextRecordAt: nextRecordAt === null ? null : at(nextRecordAt),
});
/** История от новой записи к старой, как её отдаёт Git. */
const history = (...moves: [string, string][]): BaseMove[] =>
  moves.map(([time, commit]) => ({ at: at(time), commit }));
const decide = (
  base: TaskBase | undefined,
  run: TaskRunStart,
  moves: BaseMove[] = [],
  current: string | null = newest,
) => decideLawCommit({ base, run, history: moves, current: current ?? undefined });
const known = (commit: string) => ({ state: "known", commit });
const unknown = (reason: string) => ({ state: "unknown", reason });

describe("Коммит закона задачи без возврата", () => {
  // Scenario: observation/task-law / Базовая ветка сдвинулась после взятия задачи
  test("Ветка сдвинулась после взятия: коммит из документа", () => {
    expect(decide(onBranch(), firstRun, history(["10:00:00", fresh]))).toEqual(known(taken));
  });

  // Scenario: observation/task-law / Базовая ветка сдвинулась после взятия задачи
  test("Документ старого вида называет только коммит базы: коммит из документа", () => {
    expect(decide({ ref: null, kind: null, commit: taken }, firstRun)).toEqual(known(taken));
  });

  // Scenario: observation/task-law / Базовая ветка сдвинулась после взятия задачи
  test("Базой служит ветка `release/1.18`: коммит из документа", () => {
    expect(decide(onBranch("release/1.18"), firstRun)).toEqual(known(taken));
  });

  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test("Истории нет, возврата не было: коммит из документа", () => {
    expect(decide(onBranch(), firstRun, [], null)).toEqual(known(taken));
  });
});

describe("Коммит закона после возврата в работу", () => {
  // Scenario: observation/task-law / Задача вернулась после сдвига ветки
  test("Ветка скачана через 6 секунд после возврата, запись о круге через 10 минут", () => {
    const moves = history(["10:00:06", fresh], ["09:00:00", older]);
    expect(decide(onBranch(), resumed("10:10:00"), moves)).toEqual(known(fresh));
  });

  // Scenario: observation/task-law / Задача вернулась после сдвига ветки
  test("Возвратов три: коммит на момент записи после последнего", () => {
    const moves = history(["12:00:06", newest], ["11:00:06", fresh], ["10:00:06", older]);
    expect(decide(onBranch(), resumed("12:05:00"), moves)).toEqual(known(newest));
  });

  // Scenario: observation/task-law / Задача вернулась после сдвига ветки
  test("При возврате ветка не сдвигалась: коммит, который стоял до возврата", () => {
    const moves = history(["08:00:00", older]);
    expect(decide(onBranch(), resumed("10:10:00"), moves)).toEqual(known(older));
  });

  // Scenario: observation/task-law / Ветка сдвинулась после возврата
  test("Ветка сдвинулась после записи о круге: коммит, на котором задачу вернули", () => {
    const moves = history(["11:00:00", newest], ["10:00:06", fresh]);
    expect(decide(onBranch(), resumed("10:10:00"), moves)).toEqual(known(fresh));
  });

  // Scenario: observation/task-law / Ветка сдвинулась после возврата
  test("Запись о круге и сдвиг ветки в одну секунду: коммит, который стоял до этой секунды", () => {
    const moves = history(["10:10:00", newest], ["10:00:06", fresh]);
    expect(decide(onBranch(), resumed("10:10:00"), moves)).toEqual(known(fresh));
  });

  // Scenario: observation/task-law / После возврата ещё нет записи
  test("Записи после возврата ещё нет: нынешний коммит ветки", () => {
    const moves = history(["09:00:00", older]);
    expect(decide(onBranch(), resumed(null), moves, fresh)).toEqual(known(fresh));
  });

  // Scenario: observation/task-law / Базой задачи служит коммит
  test("Базой служит коммит: он и остаётся коммитом закона", () => {
    const base: TaskBase = { ref: taken, kind: "commit", commit: taken };
    expect(decide(base, resumed("10:10:00"), history(["10:00:06", fresh]))).toEqual(known(taken));
  });
});

describe("Коммит закона задачи неизвестен", () => {
  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test.each([
    ["возврата не было", firstRun],
    ["возврат был", resumed("10:10:00")],
  ])("Документ не называет базу, %s", (_case, run) => {
    expect(decide(undefined, run, history(["10:00:06", fresh]))).toEqual(unknown("baseNotNamed"));
  });

  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test("Возврат был, а базой служит тег", () => {
    const base: TaskBase = { ref: "v1.18", kind: "tag", commit: taken };
    expect(decide(base, resumed("10:10:00"), history(["10:00:06", fresh]))).toEqual(
      unknown("baseIsTag"),
    );
  });

  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test("Возврат был раньше самой старой записи истории", () => {
    const moves = history(["11:00:00", fresh]);
    expect(decide(onBranch(), resumed("10:10:00"), moves)).toEqual(unknown("historyTooShort"));
  });

  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test("Истории ветки в клоне нет совсем, возврат был", () => {
    expect(decide(onBranch(), resumed("10:10:00"), [])).toEqual(unknown("historyTooShort"));
  });

  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test("Базовой ветки больше нет в клоне, возврат был, записи после него нет", () => {
    expect(decide(onBranch(), resumed(null), [], null)).toEqual(unknown("historyTooShort"));
  });

  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test("Возврат был, а документ старого вида не называет ветку базы", () => {
    const base: TaskBase = { ref: null, kind: null, commit: taken };
    expect(decide(base, resumed("10:10:00"), history(["10:00:06", fresh]))).toEqual(
      unknown("baseNotNamed"),
    );
  });
});
