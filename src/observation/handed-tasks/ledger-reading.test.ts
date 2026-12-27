import { appendFileSync, chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { createObservedWork } from "../observed-work/observed-work.ts";
import { createLedgerReading } from "./ledger-reading.ts";

const line = (taskNumber: string, changed: object = {}) =>
  `${JSON.stringify({
    version: 1,
    type: "taskOutcome",
    taskId: `github:anna/bakery#${taskNumber}`,
    outcome: "awaitingHuman",
    parkReason: "escalation",
    stage: "Доработка",
    finishedAt: "2026-01-15T12:00:00Z",
    ...changed,
  })}\n`;

/** Папка фабрик с журналами. */
function createLedger() {
  const folder = createTemporaryFolder([
    "projects/bakery/serve/default/",
    "projects/weather/serve/default/",
  ]);
  onTestFinished(folder.remove);
  const work = createObservedWork();
  const read = createLedgerReading(() => work);
  const fileOf = (name: string, project = "bakery") =>
    join(folder.path, "projects", project, "serve/default", name);
  return {
    work,
    fileOf,
    handed: async (project = "bakery") =>
      (await read({ ...factory(project), home: folder.path })).map((task) => task.taskNumber),
  };
}

const today = "ledger-2026-01-15.jsonl";

// Scenario: observation/handed-tasks / Журнала нет
test("Журнала нет или он пуст: фабрика не передавала задач", async () => {
  const { fileOf, handed } = createLedger();
  expect(await handed()).toEqual([]);
  expect(await handed("never-started")).toEqual([]);
  writeFileSync(fileOf(today), "");
  expect(await handed()).toEqual([]);
});

// Scenario: observation/handed-tasks / Запись о передаче сделана 40 дней назад
test("В папке 30 файлов журнала, запись в первом: задача передана", async () => {
  const { fileOf, handed } = createLedger();
  for (let day = 10; day < 40; day++) {
    writeFileSync(fileOf(`ledger-2025-${day}.jsonl`), line(String(day), { outcome: "delivered" }));
  }
  appendFileSync(fileOf("ledger-2025-10.jsonl"), line("141"));
  expect(await handed()).toEqual(["141"]);
});

// Scenario: observation/finished-rounds / Гном закончил круг работы
test("Записи о кругах и об исходах в одном файле: прочитаны и те и другие", async () => {
  const { fileOf, handed, work } = createLedger();
  const round = { type: "roundOutcome", role: "transform", status: "completed", attempt: 2 };
  const before = line("155", { ...round, at: "2026-01-15T11:00:00Z" });
  const after = line("155", { ...round, at: "2026-01-15T13:00:00Z" });
  writeFileSync(fileOf(today), before + line("7", { type: "sweepTick" }) + line("155") + after);
  expect(await handed()).toEqual(["155"]);
  expect(work.of("155")).toMatchObject([{ kind: "workRoundFinished", attempt: 2 }]);
});

test("Другие файлы в папке фабрики журналом не считаются", async () => {
  const { fileOf, handed } = createLedger();
  for (const name of ["snapshot.json", "ledger-2026-01-15.jsonl.bak", "old-ledger-1.jsonl"]) {
    writeFileSync(fileOf(name), line("155"));
  }
  expect(await handed()).toEqual([]);
});

// Scenario: observation/handed-tasks / Фабрика передала задачу при открытой странице
test("Фабрика дописала строку и начала новый файл: обе записи прочитаны", async () => {
  const { fileOf, handed } = createLedger();
  writeFileSync(fileOf(today), line("155"));
  expect(await handed()).toEqual(["155"]);
  appendFileSync(fileOf(today), line("170"));
  expect(await handed()).toEqual(["155", "170"]);
  writeFileSync(fileOf("ledger-2026-01-16.jsonl"), line("171"));
  expect(await handed()).toEqual(["155", "170", "171"]);
});

// Scenario: observation/handed-tasks / Строка журнала испорчена
test("Последняя строка записана наполовину: прочитана, когда фабрика её дописала", async () => {
  const { fileOf, handed } = createLedger();
  const whole = Buffer.from(line("170"));
  // Граница проходит посреди русской буквы, поэтому текст нельзя читать по частям.
  const half = whole.indexOf(Buffer.from("работка")) + 1;
  writeFileSync(fileOf(today), Buffer.concat([Buffer.from(line("155")), whole.subarray(0, half)]));
  expect(await handed()).toEqual(["155"]);
  appendFileSync(fileOf(today), whole.subarray(half));
  expect(await handed()).toEqual(["155", "170"]);
});

// Scenario: observation/handed-tasks / Журнала нет
test("К одному файлу нет доступа: остальные файлы и вторая фабрика прочитаны", async () => {
  const { fileOf, handed } = createLedger();
  writeFileSync(fileOf(today), line("155"));
  chmodSync(fileOf(today), 0o000);
  writeFileSync(fileOf(today, "weather"), line("8"));
  expect(await handed()).toEqual([]);
  writeFileSync(fileOf("ledger-2026-01-16.jsonl"), line("170"));
  expect(await handed()).toEqual(["170"]);
  expect(await handed("weather")).toEqual(["8"]);
});
