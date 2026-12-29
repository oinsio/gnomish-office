import { expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import type { BranchRecord } from "../git/branch-history.ts";
import type { BaseMove, TaskBase } from "./law-commit.ts";
import { listRuns } from "./task-runs.ts";

const at = (time: string) => Temporal.Instant.from(`2026-12-28T${time}:00Z`);
const taken = "a".repeat(40);
const older = "b".repeat(40);
const fresh = "c".repeat(40);
const onBranch: TaskBase = { ref: "main", kind: "branch", commit: taken };

const started = "gnomish: task started";
const resumed = "gnomish: task resumed";
const round = "gnomish: round implement#0";
/** Записи ветки задачи от новой к старой, как их отдаёт Git. */
const records = (...written: [string, string][]): BranchRecord[] =>
  written.map(([time, subject]) => ({ at: at(time), subject })).reverse();
/** История базовой ветки от новой записи к старой. */
const history = (...moves: [string, string][]): BaseMove[] =>
  moves.map(([time, commit]) => ({ at: at(time), commit })).reverse();

const known = (commit: string) => ({ state: "known", commit });
const list = (written: BranchRecord[], base = onBranch, moves: BaseMove[] = []) =>
  listRuns(written, base, { history: moves, current: fresh }).map(({ startedAt, law }) => [
    startedAt.toString().slice(11, 16),
    law,
  ]);

// Scenario: observation/task-law / Три подхода задачи
test("Возвратов не было: один подход с коммитом из документа задачи", () => {
  expect(list(records(["09:00", started], ["09:10", round]))).toEqual([["09:00", known(taken)]]);
});

// Scenario: observation/task-law / Три подхода задачи
test("Взятие и два возврата: у каждого подхода коммит, на котором ветка стояла перед его первой записью", () => {
  const written = records(
    ["09:00", started],
    ["09:10", round],
    ["11:00", resumed],
    ["11:10", round],
    ["13:00", resumed],
    ["13:10", round],
  );
  const moves = history(["08:00", taken], ["10:00", older], ["12:00", fresh]);
  expect(list(written, onBranch, moves)).toEqual([
    ["09:00", known(taken)],
    ["11:00", known(older)],
    ["13:00", known(fresh)],
  ]);
});

// Scenario: observation/task-law / Три подхода задачи
test("После последнего возврата записи ещё нет: его закон равен нынешнему коммиту ветки", () => {
  const written = records(["09:00", started], ["11:00", resumed]);
  expect(list(written, onBranch, history(["08:00", taken]))).toEqual([
    ["09:00", known(taken)],
    ["11:00", known(fresh)],
  ]);
});

// Scenario: observation/task-law / Три подхода задачи
test("Записи о взятии в ветке нет, возвраты есть: подходы начинаются с первого возврата", () => {
  const written = records(["11:00", resumed], ["11:10", round]);
  expect(list(written, onBranch, history(["10:00", older]))).toEqual([["11:00", known(older)]]);
});

// Scenario: observation/task-law / Три подхода задачи
test("Записей о взятии и возвратах нет: подходов нет", () => {
  expect(list(records(["09:10", round]))).toEqual([]);
});

// Scenario: observation/task-law / Закон одного подхода неизвестен
test("История базовой ветки не достаёт до возврата: закон этого подхода неизвестен, а прежнего известен", () => {
  const written = records(["09:00", started], ["11:00", resumed], ["11:10", round]);
  expect(list(written, onBranch, history(["12:00", fresh]))).toEqual([
    ["09:00", known(taken)],
    ["11:00", { state: "unknown", reason: "historyTooShort" }],
  ]);
});

// Scenario: observation/task-law / Закон одного подхода неизвестен
test("Базой служит коммит: у всех подходов коммит из документа", () => {
  const base: TaskBase = { ref: taken, kind: "commit", commit: taken };
  const written = records(["09:00", started], ["11:00", resumed], ["11:10", round]);
  expect(list(written, base)).toEqual([
    ["09:00", known(taken)],
    ["11:00", known(taken)],
  ]);
});
