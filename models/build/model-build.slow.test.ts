import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test, vi } from "vitest";
import { createTemporaryFolder } from "../../tests/fixtures/temporary-folder.ts";
import { createTrialModels, type TrialModels } from "../../tests/fixtures/trial-models.ts";
import { type BuildTools, buildModels } from "./model-build.ts";
import { openPictureBrowser } from "./sheets/picture-browser.ts";

/** Пробная папка с описаниями названных моделей. */
function createTrialFolder(...names: string[]): TrialModels {
  const { path, remove } = createTemporaryFolder();
  onTestFinished(remove);
  const trial = createTrialModels(path);
  for (const name of names) trial.describe(name);
  return trial;
}

/** Запускает сборку и требует, чтобы она удалась. */
function build(trial: TrialModels, ...words: string[]) {
  const { exitCode, output } = trial.build(...words);
  expect(exitCode, output).toBe(0);
  return output;
}

/** Собирает в этом же процессе, чтобы подменить часть внешнего мира. */
const buildHere = (trial: TrialModels, tools: Partial<BuildTools> = {}, models: string[] = []) =>
  buildModels(trial.root, { models, isDraft: false }, { say: () => {}, ...tools });

/** Содержимое всех файлов папки готовых моделей. */
const builtOf = (trial: TrialModels) =>
  Object.fromEntries(
    trial
      .filesIn("built")
      .map((file) => [file, readFileSync(join(trial.root, "built", file), "base64")]),
  );

const allFiles = ["inventory.json", "pebble.glb", "twig.glb"];

// Scenario: models/model-build / Собраны все модели пробной папки
test("Собраны все модели пробной папки: описание одно", () => {
  const trial = createTrialFolder("twig");
  build(trial);
  expect(trial.filesIn("built")).toEqual(["inventory.json", "twig.glb"]);
  expect(Object.keys(trial.readInventory())).toEqual(["twig"]);
});

// Scenario: models/model-build / Собраны все модели пробной папки
test("Собраны все модели пробной папки: описаний нет", () => {
  const trial = createTrialFolder();
  build(trial);
  expect(trial.filesIn("built")).toEqual(["inventory.json"]);
  expect(trial.readInventory()).toEqual({});
});

// Scenario: models/model-build / Собрана одна модель
test("Собрана одна модель: названы обе", () => {
  const trial = createTrialFolder("pebble", "twig");
  build(trial);
  const builtWithoutNames = builtOf(trial);
  rmSync(join(trial.root, "built"), { recursive: true });
  build(trial, "pebble", "twig");
  expect(builtOf(trial)).toEqual(builtWithoutNames);
});

// Scenario: models/model-build / Черновик лежит отдельно
test("Черновик лежит отдельно: обычной сборки ещё не было", () => {
  const trial = createTrialFolder("pebble", "twig");
  build(trial, "--draft", "pebble");
  expect(trial.filesIn("draft")).toEqual(["pebble.glb"]);
  expect(existsSync(join(trial.root, "built"))).toBe(false);
});

// Scenario: models/model-build / Черновик лежит отдельно
test("Черновик лежит отдельно: черновую сборку запустили дважды и без названий", () => {
  const trial = createTrialFolder("pebble", "twig");
  build(trial);
  const before = builtOf(trial);
  build(trial, "--draft");
  expect(trial.filesIn("draft")).toEqual(["pebble.glb", "twig.glb"]);
  const firstDraft = readFileSync(trial.modelFile("pebble", "draft"));
  trial.change("pebble", () => ({ motions: ["Roll", "Spin"] }));
  build(trial, "--draft");
  expect(readFileSync(trial.modelFile("pebble", "draft")).equals(firstDraft)).toBe(false);
  expect(builtOf(trial)).toEqual(before);
});

// Scenario: models/model-build / Сборку запустили второй раз
test("Сборку запустили второй раз: другое число потоков, порядок моделей и время", async () => {
  const trial = createTrialFolder("pebble", "twig");
  onTestFinished(() => {
    vi.useRealTimers();
  });
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-01-01") });
  await buildHere(trial, { crewSize: 1 });
  const before = builtOf(trial);
  expect(Object.keys(before)).toEqual(allFiles);
  rmSync(join(trial.root, "built"), { recursive: true });
  vi.setSystemTime(new Date("2027-06-15"));
  await buildHere(trial, { crewSize: 4 }, ["twig", "pebble"]);
  expect(builtOf(trial)).toEqual(before);
});

// Scenario: models/model-build / Одна из двух моделей не собралась
test("Одна из двух моделей не собралась: ошибка в первой", () => {
  const trial = createTrialFolder("pebble", "twig");
  build(trial);
  const before = builtOf(trial);
  trial.change("pebble", () => ({ bone: "tail" }));
  expect(trial.build().output).toContain("Модель pebble, шаг «скелет»: нет кости tail");
  expect(builtOf(trial)).toEqual(before);
});

// Scenario: models/model-build / Одна из двух моделей не собралась
test("Одна из двух моделей не собралась: осталась папка прерванной сборки", () => {
  const trial = createTrialFolder("pebble", "twig");
  mkdirSync(join(trial.root, ".building"));
  writeFileSync(join(trial.root, ".building", "moss.glb"), "недописанное");
  build(trial);
  expect(trial.filesIn("built")).toEqual(allFiles);
  expect(existsSync(join(trial.root, ".building"))).toBe(false);
});

// Scenario: models/model-build / Сборка не удалась до первой сборки
test("Сборка не удалась до первой сборки: папки готовых моделей не появилось", () => {
  const trial = createTrialFolder("pebble");
  trial.change("pebble", () => ({ bone: "tail" }));
  expect(trial.build().exitCode).toBe(1);
  expect(existsSync(join(trial.root, "built"))).toBe(false);
});

// Scenario: models/model-build / Нет браузера для картинок
test("Нет браузера для картинок: он закрылся во время сборки", async () => {
  const trial = createTrialFolder("pebble", "twig");
  build(trial);
  const before = builtOf(trial);
  const openPictures = async () => {
    const pictures = await openPictureBrowser();
    await pictures.close();
    return pictures;
  };
  await expect(buildHere(trial, { openPictures })).rejects.toThrow(
    "Модель pebble, шаг «краска»: браузер, который сжимает картинки, закрылся. Исправь описание модели",
  );
  expect(builtOf(trial)).toEqual(before);
});

// Scenario: models/model-inventory / Названную модель собирают при повреждённой описи
test("Названную модель собирают при повреждённой описи: описи нет совсем", () => {
  const trial = createTrialFolder("pebble", "twig");
  build(trial);
  rmSync(trial.inventoryFile);
  build(trial, "pebble");
  expect(Object.keys(trial.readInventory())).toEqual(["pebble"]);
  expect(trial.check().output).toBe(
    "Файла twig.glb нет в описи. Удали его или собери модель twig\n",
  );
});
