import { expect, test } from "vitest";
import { squarePart, turnMotion } from "../../tests/fixtures/tiny-description.ts";
import { assembleTiny } from "../../tests/fixtures/tiny-model.ts";
import type { ModelDescription } from "./model-description.ts";
import { readSourceFile } from "./model-file/source-file.ts";

const fail = () => {
  throw new Error("потерян файл");
};

test("сборка считает треугольники всех частей", async () => {
  expect((await assembleTiny()).triangles).toBe(3);
});

const failures: [string, Partial<ModelDescription>, string][] = [
  ["часть не вылепилась", { parts: fail }, "шаг «форма»: потерян файл"],
  ["картинка не нарисовалась", { pictures: fail }, "шаг «краска»: потерян файл"],
  ["кости не расставились", { bones: fail }, "шаг «скелет»: потерян файл"],
  ["движения не прочитались", { motions: fail }, "шаг «движения»: потерян файл"],
  [
    "файл не записался",
    // Такой материал нельзя записать текстом.
    { materials: [{ name: "Stone", size: 1n }] },
    "шаг «запись»: Do not know how to serialize a BigInt",
  ],
  [
    "движение называет кость, которой нет",
    { motions: () => [turnMotion("Roll", { name: "tail" })] },
    "шаг «движения»: движение Roll называет кость tail, которой нет",
  ],
  [
    "вершину ведёт кость, которой нет",
    { parts: () => [squarePart("Stone", { bones: [[["tail", 1]]] })] },
    "шаг «скелет»: нет кости tail",
  ],
  [
    "у вершины нет координат",
    { parts: () => [squarePart("Stone"), squarePart("Chip", { points: [0, 0, Number.NaN] })] },
    "шаг «форма»: у части Chip есть вершина без координат",
  ],
  [
    "входного файла со скелетом нет",
    { bones: () => readSourceFile("sources/lost.glb") as never },
    "шаг «скелет»: нет файла lost.glb",
  ],
];

// Scenario: models/model-build / Ошибка в описании
test.each(failures)("Ошибка в описании: %s", async (_case, changes, reason) => {
  await expect(assembleTiny(changes)).rejects.toThrow(
    `Модель pebble, ${reason}. Исправь описание модели`,
  );
});

// Scenario: models/model-inventory / Модель без движений
test("Модель без движений: в модели нет и частей", async () => {
  await expect(assembleTiny({ parts: () => [] })).rejects.toThrow(
    "Модель pebble, шаг «форма»: в модели нет ни одной части. Исправь описание модели",
  );
});
