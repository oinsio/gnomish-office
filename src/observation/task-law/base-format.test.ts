import { expect, test } from "vitest";
import { writtenTask } from "../../../tests/fixtures/written-documents.ts";
import { translateBase } from "./base-format.ts";

const commit = "3bb10ebb00000000000000000000000000000000";
const long = "4cc20fcc".padEnd(64, "0");
/** Документ задачи, в котором о базе сказано только названное. */
function document(fields: Record<string, unknown>) {
  const { baseCommit: _usual, ...task } = writtenTask("github:anna/bakery#170");
  return JSON.stringify({ ...task, ...fields });
}

// Scenario: observation/task-law / Базовая ветка сдвинулась после взятия задачи
test.each([
  ["ветка", { baseCommit: commit, baseRef: "main", baseKind: "branch" }, "main", "branch"],
  ["тег", { baseCommit: commit, baseRef: "v1.18", baseKind: "tag" }, "v1.18", "tag"],
  ["коммит", { baseCommit: commit, baseRef: commit, baseKind: "commit" }, commit, "commit"],
])("Документ называет базу, %s: известны её имя, вид и коммит", (_name, fields, ref, kind) => {
  expect(translateBase(document(fields))).toEqual({ ref, kind, commit });
});

// Scenario: observation/task-law / Базовая ветка сдвинулась после взятия задачи
test("Номер коммита из 64 знаков тоже годится", () => {
  const fields = { baseCommit: long, baseRef: "main", baseKind: "branch" };
  expect(translateBase(document(fields))).toEqual({ ref: "main", kind: "branch", commit: long });
});

// Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
test.each([
  ["поля нет", {}],
  ["стоит null", { baseCommit: null }],
  ["номер из одних нулей", { baseCommit: "0".repeat(40) }],
  ["номер короче полного", { baseCommit: commit.slice(0, 39) }],
  ["номер длиннее полного", { baseCommit: `${commit}0` }],
  ["в номере посторонний знак", { baseCommit: `${commit.slice(0, 39)}g` }],
  ["перед номером лишние слова", { baseCommit: `x ${commit}` }],
  ["после номера лишние слова", { baseCommit: `${commit} x` }],
  ["вместо номера число", { baseCommit: 7 }],
])("Документ не называет коммит базы, %s: базы нет", (_name, fields) => {
  const named = { baseRef: "main", baseKind: "branch", ...fields };
  expect(translateBase(document(named))).toBeUndefined();
});

// Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
test.each([
  ["имени и вида нет", {}],
  ["вид назван незнакомым словом", { baseRef: 5, baseKind: "worktree" }],
])("Документ старого вида, %s: коммит известен, а имя и вид нет", (_name, fields) => {
  expect(translateBase(document({ baseCommit: commit, ...fields }))).toEqual({
    ref: null,
    kind: null,
    commit,
  });
});

// Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
test.each([
  ["документа нет", undefined],
  ["документ записан наполовину", '{"version": 1, "baseCom'],
])("База не прочитана, %s: это отказ, а не отсутствие базы", (_name, written) => {
  expect(translateBase(written)).toMatchObject({ reason: expect.any(String) });
});
