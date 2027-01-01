import { readFileSync, statSync } from "node:fs";
import { expect } from "@playwright/test";
import {
  createModelFiles,
  type ModelData,
  readModelData,
} from "../../../models/build/inventory/model-document.ts";
import { openModel } from "../../fixtures/opened-model.ts";
import { Then, When } from "../scenario-test.ts";

When("агент распаковывает файл готовой модели {value}", async ({ trialModels, packing }, model) => {
  const name = model as string;
  const files = await createModelFiles();
  const read = async (file: Uint8Array) => readModelData(await files.readBinary(file));
  packing.before = await read(trialModels.buildUncompressed(name));
  packing.after = await read(readFileSync(trialModels.modelFile(name)));
});

/** Одна и та же сторона модели до сжатия и после распаковки. В модели она есть. */
function compare<T>(
  packing: { before?: ModelData; after?: ModelData },
  side: (data: ModelData) => T[],
) {
  const [before, after] = [packing.before, packing.after].map((data) => side(data as ModelData));
  expect(before).not.toHaveLength(0);
  expect(after).toEqual(before);
}

// Имя модели уже назвал шаг, который её распаковал.
Then("вершины распакованной модели {value} совпадают с несжатыми", ({ packing }, _model) =>
  compare(packing, ({ parts }) => parts.map(({ name, vertices }) => ({ name, vertices }))),
);

Then("движения распакованной модели {value} совпадают с несжатыми", ({ packing }, _model) =>
  compare(packing, ({ motions }) => motions),
);

Then("картинки распакованной модели {value} совпадают с несжатыми", ({ packing }, _model) =>
  compare(packing, ({ pictures }) => pictures),
);

Then(
  "треугольники распакованной модели {value} те же, идут в том же порядке и смотрят в ту же сторону",
  ({ packing }, _model) =>
    compare(packing, ({ parts }) => parts.map(({ name, triangles }) => ({ name, triangles }))),
);

When(
  "агент сравнивает файл готовой модели {value} с несжатой моделью {value}",
  ({ trialModels, packing }, packed: string, raw: string) => {
    packing.sizes = {
      packed: statSync(trialModels.modelFile(packed)).size,
      raw: trialModels.buildUncompressed(raw).length,
    };
  },
);

Then("файл готовой модели {value} меньше несжатого", ({ packing }, _model) => {
  const { packed, raw } = packing.sizes as { packed: number; raw: number };
  expect(packed).toBeGreaterThan(0);
  expect(packed).toBeLessThan(raw);
});

When(
  "библиотека трёхмерной графики цеха открывает файл готовой модели {value}",
  async ({ page, trialModels, packing }, model: string) => {
    packing.opened = await openModel(page, trialModels.modelFile(model));
  },
);

Then("в открытой модели есть части {values}", ({ packing }, parts: string[]) => {
  expect(packing.opened?.parts).toEqual(parts);
});

Then("в открытой модели есть движение {value}", ({ packing }, motion: string) => {
  expect(packing.opened?.motions).toEqual([motion]);
});
