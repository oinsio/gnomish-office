import { expect, test } from "vitest";
import { squarePart } from "../../tests/fixtures/tiny-description.ts";
import { assembleTiny } from "../../tests/fixtures/tiny-model.ts";
import { createModelFiles, readModelData } from "./inventory/model-document.ts";
import type { ModelDescription, Part } from "./model-description.ts";
import { compressWithoutLoss } from "./packing.ts";

/** Полоса из квадратов, у которой вершин больше, чем можно назвать короткими номерами. */
function longStrip(vertices: number): Part {
  const numbers = Array.from({ length: vertices }, (_, vertex) => vertex);
  return squarePart("Strip", {
    points: numbers.flatMap((vertex) => [vertex * 0.001, vertex % 2, 0]),
    normals: numbers.flatMap(() => [0, 0, 1]),
    uv: numbers.flatMap((vertex) => [vertex / vertices, vertex % 2]),
    triangles: numbers.slice(2).flatMap((vertex) => [vertex - 2, vertex - 1, vertex]),
    bones: numbers.map(() => [["root", 1]]),
  });
}

const fur = squarePart("Fur", {
  colors: [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 0.5],
  marks: Array.from({ length: 48 }, (_, mark) => mark / 48),
});

const cases: [string, Partial<ModelDescription>, number, string[]][] = [
  ["в части больше 65 535 вершин", { parts: () => [longStrip(65_537)] }, 65_537, []],
  [
    "у части есть вторая форма",
    {
      parts: () => [
        squarePart("Mouth", {
          pointShifts: [0, 0.1, 0, 0, 0.2, 0, 0, 0.3, 0, 0, 0.4, 0],
          normalShifts: [0, 0, 0, 0.1, 0, 0, 0, 0.1, 0, 0, 0, 0.1],
        }),
      ],
    },
    4,
    ["1 NORMAL", "1 POSITION"],
  ],
  [
    "у вершин есть приметы окраса и цвет",
    { parts: () => [fur] },
    4,
    ["0 COLOR_0", "0 _MARKS_A", "0 _MARKS_B", "0 _MARKS_C"],
  ],
  ["движений нет", { motions: () => [] }, 4, []],
];

// Scenario: models/lossless-packing / Распакованная модель совпадает с несжатой
test.each(cases)(
  "Распакованная модель совпадает с несжатой: %s",
  async (...[, changes, count, kinds]) => {
    const files = await createModelFiles();
    const { file } = await assembleTiny(changes);
    const before = readModelData(await files.readBinary(file));
    const [part] = before.parts;
    // Имя данных начинается с номера формы и назначения, дальше идёт вид чисел.
    const names = part?.vertices.map(({ name }) => name.split(" ").slice(0, 2).join(" "));
    expect(names).toEqual(expect.arrayContaining(kinds));
    const points = part?.vertices.find(({ name }) => name.startsWith("0 POSITION"));
    expect(points?.data.byteLength).toBe(count * 12);

    const packed = await compressWithoutLoss(file, files);
    expect(readModelData(await files.readBinary(packed))).toEqual(before);
  },
);
