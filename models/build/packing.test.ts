import type { Accessor, Document } from "@gltf-transform/core";
import fc from "fast-check";
import { expect, test } from "vitest";
import { squarePart } from "../../tests/fixtures/tiny-description.ts";
import { assembleTiny } from "../../tests/fixtures/tiny-model.ts";
import { createModelFiles, readModelData } from "./inventory/model-document.ts";
import { type Compress, compressWithoutLoss, packModel } from "./packing.ts";

/** Сжатие, которое портит модель. */
const spoilWith =
  (spoil: (document: Document) => void): Compress =>
  async (file, files) => {
    const document = await files.readBinary(file);
    spoil(document);
    return files.writeBinary(document);
  };

/** Меняет числа одного массива. */
function edit(accessor: Accessor | null | undefined, change: (numbers: number[]) => number[]) {
  const numbers = accessor?.getArray();
  if (!numbers) throw new Error("в пробной модели нет нужных данных");
  numbers.set(change(Array.from(numbers)));
}

const stoneOf = (document: Document) => document.getRoot().listMeshes()[0]?.listPrimitives()[0];
const changeTriangles = (change: (numbers: number[]) => number[]) =>
  spoilWith((document) => edit(stoneOf(document)?.getIndices(), change));

const packTiny = async (compress: Compress) =>
  packModel("pebble", (await assembleTiny()).file, compress);

const refusal = (changed: string) => `Модель pebble: сжатие изменило ${changed}. Файл не записан`;

// Scenario: models/lossless-packing / Сжатие испортило модель
test("Сжатие испортило модель", async () => {
  const moveVertex = spoilWith((document) =>
    edit(stoneOf(document)?.getAttribute("POSITION"), ([x = 0, ...rest]) => [x + 0.5, ...rest]),
  );
  await expect(packTiny(moveVertex)).rejects.toThrow(refusal("вершины части Stone"));
});

// Scenario: models/lossless-packing / Сжатие испортило модель
test("Сжатие испортило модель: изменён один ключ движения", async () => {
  const changeKey = spoilWith((document) =>
    edit(
      document.getRoot().listAnimations()[0]?.listSamplers()[0]?.getOutput(),
      ([x = 0, ...rest]) => [x + 1, ...rest],
    ),
  );
  await expect(packTiny(changeKey)).rejects.toThrow(refusal("движение Roll"));
});

// Scenario: models/lossless-packing / Сжатие испортило модель
test("Сжатие испортило модель: изменён один байт картинки", async () => {
  const changePicture = spoilWith((document) =>
    document
      .getRoot()
      .listTextures()[0]
      ?.setImage(new Uint8Array([10, 20, 31])),
  );
  await expect(packTiny(changePicture)).rejects.toThrow(refusal("картинку Stone:color"));
});

// Scenario: models/lossless-packing / Сжатие испортило модель
test.each([
  ["развёрнут один треугольник", [0, 2, 1, 0, 2, 3]],
  ["два треугольника поменялись местами", [0, 2, 3, 0, 1, 2]],
])("Сжатие испортило модель: %s", async (_case, triangles) => {
  await expect(packTiny(changeTriangles(() => triangles))).rejects.toThrow(
    refusal("треугольники части Stone"),
  );
});

// Scenario: models/lossless-packing / Сжатие испортило модель
test("Сжатие испортило модель: треугольник записан с другой вершины и не развёрнут", async () => {
  const { data } = await packTiny(changeTriangles(() => [1, 2, 0, 3, 0, 2]));
  expect(data.parts.map(({ name }) => name)).toEqual(["Stone", "Chip"]);
});

// Scenario: models/lossless-packing / Сжатие испортило модель
test("Сжатие испортило модель: пропали часть и движение", async () => {
  const lose = spoilWith((document) => {
    document.getRoot().listMeshes()[1]?.dispose();
    document.getRoot().listAnimations()[1]?.dispose();
  });
  await expect(packTiny(lose)).rejects.toThrow(
    refusal("вершины части Chip, треугольники части Chip, движение Spin"),
  );
});

// Scenario: models/lossless-packing / Сжатие испортило модель
test("Сжатие испортило модель: у части появились лишние данные", async () => {
  const addColor = spoilWith((document) => {
    const stone = stoneOf(document);
    stone?.setAttribute("TEXCOORD_1", stone.getAttribute("TEXCOORD_0"));
  });
  await expect(packTiny(addColor)).rejects.toThrow(refusal("вершины части Stone"));
});

const coordinate = fc.float({ min: -2, max: 2, noNaN: true });
/** Случайная сетка: несколько вершин и треугольники из любых трёх. */
const anyMesh = fc.integer({ min: 3, max: 40 }).chain((count) =>
  fc.record({
    points: fc.array(coordinate, { minLength: count * 3, maxLength: count * 3 }),
    triangles: fc
      .array(fc.uniqueArray(fc.nat(count - 1), { minLength: 3, maxLength: 3 }), { minLength: 1 })
      .map((triangles) => triangles.flat()),
  }),
);

// Scenario: models/lossless-packing / Распакованная модель совпадает с несжатой
test("Распакованная модель совпадает с несжатой: любая случайная сетка", async () => {
  const files = await createModelFiles();
  const check = fc.asyncProperty(anyMesh, async ({ points, triangles }) => {
    const count = points.length / 3;
    const part = squarePart("Stone", {
      points,
      triangles,
      normals: points.map(() => 0),
      uv: Array(count * 2).fill(0),
      bones: Array(count).fill([["root", 1]]),
    });
    const { file } = await assembleTiny({ parts: () => [part] });
    const packed = await compressWithoutLoss(file, files);
    const before = readModelData(await files.readBinary(file));
    expect(readModelData(await files.readBinary(packed))).toEqual(before);
  });
  await fc.assert(check, { numRuns: 40 });
});
