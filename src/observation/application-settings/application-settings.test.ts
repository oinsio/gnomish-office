import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { createApplicationSettings } from "./application-settings.ts";

function createComputer(text?: string) {
  const folder = createTemporaryFolder([]);
  onTestFinished(folder.remove);
  const file = join(folder.path, "settings.json");
  if (text !== undefined) writeFileSync(file, text);
  return { file, folder: folder.path, settings: createApplicationSettings(file) };
}

const usual = { checkIntervalSeconds: 60, brokenFile: null };
const accepted = { outcome: "accepted" };

// Scenario: observation/pipeline-reading / Файл с настройками приложения испорчен
test("Файла нет: промежуток 60 секунд, отказа нет, файл не создаётся", async () => {
  const { file, settings } = createComputer();
  expect(await settings.read()).toEqual(usual);
  expect(existsSync(file)).toBe(false);
});

// Scenario: observation/pipeline-reading / Промежуток сверки после нового запуска
test("Заданный промежуток действует сразу и после нового запуска", async () => {
  const { file, settings } = createComputer();
  expect(await settings.setCheckInterval(300)).toEqual(accepted);
  expect(await settings.read()).toEqual({ ...usual, checkIntervalSeconds: 300 });
  expect(await createApplicationSettings(file).read()).toEqual({
    ...usual,
    checkIntervalSeconds: 300,
  });
});

// Scenario: observation/pipeline-reading / Человек задаёт промежуток сверки
test("Задан тот же промежуток: отказа нет, файл не меняется", async () => {
  const { file, settings } = createComputer();
  expect(await settings.setCheckInterval(60)).toEqual(accepted);
  expect(existsSync(file)).toBe(false);
});

// Scenario: observation/pipeline-reading / Негодный промежуток сверки
test.each([9, 3601, "60", null])("Негодный промежуток %j: прежний действует", async (seconds) => {
  const { settings } = createComputer();
  await settings.setCheckInterval(300);
  expect(await settings.setCheckInterval(seconds)).toEqual({ outcome: "refused" });
  expect((await settings.read()).checkIntervalSeconds).toBe(300);
});

// Scenario: observation/pipeline-reading / Файл с настройками приложения испорчен
test.each([
  ["не JSON", "привет"],
  ["незнакомый номер формата", '{"version":2,"pipelineCheckIntervalSeconds":300}'],
  ["промежуток 5", '{"version":1,"pipelineCheckIntervalSeconds":5}'],
  ["промежуток строкой", '{"version":1,"pipelineCheckIntervalSeconds":"300"}'],
])("Файл с настройками испорчен: %s", async (_case, text) => {
  const { file, settings } = createComputer(text);
  expect(await settings.read()).toEqual({ checkIntervalSeconds: 60, brokenFile: file });
  expect(await settings.setCheckInterval(300)).toEqual({ outcome: "fileBroken", file });
  expect(readFileSync(file, "utf8")).toBe(text);
});

// Scenario: observation/pipeline-reading / Файл с настройками приложения испорчен
test("Файл исправили при работающем приложении: менять промежуток можно после нового запуска", async () => {
  const { file, settings } = createComputer("{");
  await settings.read();
  writeFileSync(file, '{"version":1,"pipelineCheckIntervalSeconds":120}');
  expect(await settings.setCheckInterval(300)).toEqual({ outcome: "fileBroken", file });
  expect(await createApplicationSettings(file).setCheckInterval(300)).toEqual(accepted);
});

// Scenario: observation/pipeline-reading / Промежуток сверки не удалось записать
test("Запись не удалась, потом удалась: вторая просьба принята", async () => {
  const { file, folder, settings } = createComputer();
  chmodSync(folder, 0o500);
  expect(await settings.setCheckInterval(300)).toEqual({ outcome: "notSaved", file });
  expect(await settings.read()).toEqual(usual);
  chmodSync(folder, 0o700);
  expect(await settings.setCheckInterval(300)).toEqual(accepted);
});

// Scenario: observation/pipeline-reading / Промежуток сверки виден на другой странице
test("Две просьбы почти одновременно: действует последняя", async () => {
  const { file, settings } = createComputer();
  await Promise.all([settings.setCheckInterval(100), settings.setCheckInterval(200)]);
  expect((await settings.read()).checkIntervalSeconds).toBe(200);
  expect((await createApplicationSettings(file).read()).checkIntervalSeconds).toBe(200);
});
