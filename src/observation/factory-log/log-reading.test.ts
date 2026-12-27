import { appendFileSync, chmodSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { createObservedWork, type ObservedWork } from "../observed-work/observed-work.ts";
import { createLogReading } from "./log-reading.ts";

const started = (taskNumber: string, time = "14:28:25,479") =>
  `2026-01-15 ${time} [main] INFO  [taskId=github:anna/bakery#${taskNumber}, stage=implement, attempt=0, component=] c.g.Listener - check started: command:npm test\n`;

/** Незнакомые строки такого размера вместе. */
const otherLines = (bytes: number) => `${"x".repeat(99)}\n`.repeat(bytes / 100);

function createLog() {
  const folder = createTemporaryFolder(["projects/bakery/logs/"]);
  onTestFinished(folder.remove);
  const works = new Map<string, ObservedWork>();
  const workOf = (instanceName: string) => {
    const work = works.get(instanceName) ?? createObservedWork();
    works.set(instanceName, work);
    return work;
  };
  const read = createLogReading((about) => workOf(about.instanceName));
  return {
    file: join(folder.path, "projects/bakery/logs/default.log"),
    nightFile: join(folder.path, "projects/bakery/logs/night.log"),
    /** Сколько раз началась проверка этой задачи. */
    startsOf: async (taskNumber: string, instanceName = "default") => {
      await read({ ...factory("bakery"), home: folder.path, instanceName });
      return workOf(instanceName).of(taskNumber).length;
    },
  };
}

// Scenario: observation/factory-log / Начало проверки осталось за пределом
test("Начало проверки осталось за пределом", async () => {
  const { file, startsOf } = createLog();
  writeFileSync(file, started("170") + otherLines(6_000_000));
  expect(await startsOf("170")).toBe(0);
});

// Scenario: observation/factory-log / Журнал меньше предела читается целиком
test("Журнал меньше предела читается целиком", async () => {
  const { file, startsOf } = createLog();
  writeFileSync(file, started("170") + otherLines(4_000_000));
  expect(await startsOf("170")).toBe(1);
});

// Scenario: observation/factory-log / Начало проверки осталось за пределом
test.each([
  ["ровно 5 мегабайт: первая строка прочитана", 0, 1],
  ["на байт больше: первая строка неизвестна", 1, 0],
])("Журнал %s", async (_case, extra, starts) => {
  const { file, startsOf } = createLog();
  const first = started("170");
  const last = started("171");
  const rest = 5_000_000 + extra - first.length - last.length;
  writeFileSync(file, `${first}${"x".repeat(rest - 1)}\n${last}`);
  expect(await startsOf("170")).toBe(starts);
  expect(await startsOf("171")).toBe(1);
});

// Scenario: observation/factory-log / Журнал меньше предела читается целиком
test("Предел пришёлся на начало строки: она прочитана", async () => {
  const { file, startsOf } = createLog();
  const line = started("170");
  writeFileSync(file, `${otherLines(100)}${line}${"x".repeat(5_000_000 - line.length - 1)}\n`);
  expect(await startsOf("170")).toBe(1);
});

// Scenario: observation/factory-log / Начало проверки осталось за пределом
test("Последняя строка длиннее предела и не дописана: прочитано то, что идёт после неё", async () => {
  const { file, startsOf } = createLog();
  writeFileSync(file, started("170") + "x".repeat(6_000_000));
  expect(await startsOf("170")).toBe(0);
  appendFileSync(file, `\n${started("171")}`);
  expect(await startsOf("171")).toBe(1);
});

// Scenario: observation/factory-log / Строка записана наполовину
test("Строку дописали позже: она прочитана один раз и целиком", async () => {
  const { file, startsOf } = createLog();
  const line = started("170");
  writeFileSync(file, line.slice(0, 60));
  expect(await startsOf("170")).toBe(0);
  appendFileSync(file, line.slice(60));
  expect(await startsOf("170")).toBe(1);
  expect(await startsOf("170")).toBe(1);
});

// Scenario: observation/factory-log / Фабрика начала новый файл журнала
test.each([
  ["короче прежнего", 1],
  ["длиннее прежнего", 50],
])("Новый файл %s: он прочитан с начала", async (_case, count) => {
  const { file, startsOf } = createLog();
  writeFileSync(file, started("170").repeat(3));
  expect(await startsOf("170")).toBe(3);
  renameSync(file, `${file}.old`);
  writeFileSync(file, started("171", "00:00:01,000").repeat(count));
  expect(await startsOf("171")).toBe(count);
  appendFileSync(file, started("172"));
  expect(await startsOf("172")).toBe(1);
  expect(await startsOf("171")).toBe(count);
});

// Scenario: observation/factory-log / У фабрики нет текстового журнала
// Scenario: observation/factory-log / Текстовый журнал нельзя прочитать
test("Журнала не было или его нельзя было прочитать: когда он появился, приложение его читает", async () => {
  const { file, startsOf } = createLog();
  expect(await startsOf("170")).toBe(0);
  writeFileSync(file, started("170"));
  chmodSync(file, 0o000);
  expect(await startsOf("170")).toBe(0);
  chmodSync(file, 0o600);
  expect(await startsOf("170")).toBe(1);
  rmSync(file);
  expect(await startsOf("170")).toBe(1);
});

// Scenario: observation/factory-log / Судья проверяет
test("Две фабрики одного проекта: каждая знает только свои проверки", async () => {
  const { file, nightFile, startsOf } = createLog();
  writeFileSync(file, started("170"));
  writeFileSync(nightFile, started("171"));
  expect(await startsOf("171")).toBe(0);
  expect(await startsOf("171", "night")).toBe(1);
  expect(await startsOf("170", "night")).toBe(0);
});
