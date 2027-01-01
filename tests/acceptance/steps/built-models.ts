import { existsSync, readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import type { ModelInventory } from "../../../models/build/inventory/inventory.ts";
import { type ModelLicense, Then, When } from "../scenario-test.ts";

const projectInventory = "models/built/inventory.json";

Then("в папке готовых моделей лежат файлы {values}", ({ trialModels }, files: string[]) => {
  expect(trialModels.filesIn("built")).toEqual([...files, "inventory.json"].sort());
});

Then("в папке черновых моделей лежит файл {value}", ({ trialModels }, file: string) => {
  expect(trialModels.filesIn("draft")).toEqual([file]);
});

Then("папка готовых моделей пуста", ({ trialModels }) => {
  expect(trialModels.filesIn("built")).toEqual([]);
});

Then("файл готовой модели {value} остался прежним", ({ trialModels, builtBefore }, model) => {
  const now = readFileSync(trialModels.modelFile(model as string));
  expect(now.equals(builtBefore.fileOf(model as string))).toBe(true);
});

Then("файл готовой модели {value} стал другим", ({ trialModels, builtBefore }, model) => {
  const now = readFileSync(trialModels.modelFile(model as string));
  expect(now.equals(builtBefore.fileOf(model as string))).toBe(false);
});

Then("опись осталась прежней", ({ trialModels, builtBefore }) => {
  expect(readFileSync(trialModels.inventoryFile, "utf8")).toBe(builtBefore.inventory());
});

Then("описи нет", ({ trialModels }) => {
  expect(existsSync(trialModels.inventoryFile)).toBe(false);
});

Then("запись описи о модели {value} осталась прежней", ({ trialModels, builtBefore }, model) => {
  const before: ModelInventory = JSON.parse(builtBefore.inventory()).models;
  const name = model as string;
  expect(before[name]).toBeDefined();
  expect(trialModels.readInventory()[name]).toEqual(before[name]);
});

When("агент читает опись моделей проекта", ({ readInventory }) => {
  readInventory.models = JSON.parse(readFileSync(projectInventory, "utf8")).models;
});

Then("опись называет модели {values}", ({ trialModels, readInventory }, names: string[]) => {
  const models = readInventory.models ?? trialModels.readInventory();
  expect(Object.keys(models).sort()).toEqual([...names].sort());
});

Then("запись описи о модели {value} называет части {values}", ({ trialModels }, model, parts) => {
  const record = trialModels.readInventory()[model as string];
  expect(Object.keys(record?.parts ?? {})).toEqual(parts);
});

Then(
  "запись описи о модели {value} называет движение {value}",
  ({ trialModels }, model, motion) => {
    const record = trialModels.readInventory()[model as string];
    expect(Object.keys(record?.motions ?? {})).toEqual([motion]);
  },
);

Then(
  "запись описи о модели {value} называет картинку {value}",
  ({ trialModels }, model, picture) => {
    const record = trialModels.readInventory()[model as string];
    expect(Object.keys(record?.pictures ?? {})).toEqual([picture]);
  },
);

Then(
  "у каждой части, движения и картинки модели {value} в описи есть отпечаток",
  ({ trialModels }, model) => {
    const { parts, motions, pictures } = trialModels.readInventory()[
      model as string
    ] as ModelInventory[string];
    const fingerprints = [parts, motions, pictures].flatMap((each) => Object.values(each));
    expect(fingerprints).toHaveLength(4);
    for (const fingerprint of fingerprints) expect(fingerprint).toMatch(/^[0-9a-f]{64}$/);
  },
);

Then("запись описи о модели {value} не называет ни одного движения", ({ trialModels }, model) => {
  expect(trialModels.readInventory()[model as string]?.motions).toEqual({});
});

Then(
  "запись описи о модели {value} называет лицензию {modelLicense}",
  ({ trialModels }, model: string, license: ModelLicense) => {
    expect(trialModels.readInventory()[model]).toMatchObject(license);
  },
);
