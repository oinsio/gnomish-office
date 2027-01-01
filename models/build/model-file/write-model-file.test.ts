import { writeFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createModelFolder } from "../../../tests/fixtures/model-folder.ts";
import { squarePart, turnMotion } from "../../../tests/fixtures/tiny-description.ts";
import { assembleTiny } from "../../../tests/fixtures/tiny-model.ts";
import { createModelFiles } from "../inventory/model-document.ts";
import type { Bone, ModelDescription } from "../model-description.ts";
import { around } from "../skeleton/rotations.ts";
import { joinGlb } from "./glb-container.ts";
import { readNumbers, readSourceFile, type SourceFile } from "./source-file.ts";

/** Собирает модель и читает её чужой библиотекой. */
async function openBuilt(changes: Partial<ModelDescription> = {}) {
  const files = await createModelFiles();
  return (await files.readBinary((await assembleTiny(changes)).file)).getRoot();
}

const bones: Bone[] = [
  { name: "root", parent: -1, place: [0, 1, 0], rotation: [0, 0, 0, 1] },
  { name: "arm", parent: 0, place: [2, 0, 0], rotation: [0, 0, 0, 1], lift: 0.5 },
  { name: "leg", parent: 0, place: [0, -1, 0], rotation: [0, 0, 0, 1] },
];

test("другая программа видит в файле вершины, треугольники и кости", async () => {
  const shares: [string, number][] = [
    ["arm", 0.25],
    ["leg", 0.75],
  ];
  const part = squarePart("Stone", { bones: [shares, shares, shares, shares] });
  const root = await openBuilt({ parts: () => [part], bones: () => bones });
  const primitive = root.listMeshes()[0]?.listPrimitives()[0];
  const numbersOf = (name: string) => [...(primitive?.getAttribute(name)?.getArray() ?? [])];
  expect(numbersOf("POSITION")).toEqual([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
  expect([...(primitive?.getIndices()?.getArray() ?? [])]).toEqual([0, 1, 2, 0, 2, 3]);
  // Первой стоит главная кость. Доли в сумме дают ровно 255.
  expect(numbersOf("JOINTS_0").slice(0, 4)).toEqual([2, 1, 0, 0]);
  expect(numbersOf("WEIGHTS_0").slice(0, 4)).toEqual([191, 64, 0, 0]);
});

test("кости стоят друг на друге, а поднятая кость поднимает и то, что на ней держится", async () => {
  const [skin] = (await openBuilt({ bones: () => bones })).listSkins();
  const joints = skin?.listJoints() ?? [];
  expect(joints.map((joint) => [joint.getName(), joint.getWorldTranslation()])).toEqual([
    ["root", [0, 1, 0]],
    ["arm", [2, 1.5, 0]],
    ["leg", [0, 0, 0]],
  ]);
});

test("сетка привязана к костям там, где её лепили, то есть без подъёма", async () => {
  const [skin] = (await openBuilt({ bones: () => bones })).listSkins();
  const matrices = skin?.getInverseBindMatrices();
  const shiftOf = (bone: number) => matrices?.getElement(bone, []).slice(12, 15);
  expect(
    [shiftOf(0), shiftOf(1), shiftOf(2)].map((shift) => shift?.map((each) => each + 0)),
  ).toEqual([
    [0, -1, 0],
    [-2, -1, 0],
    [0, 0, 0],
  ]);
});

test("повёрнутые кости другая программа ставит туда же, куда их поставила сборка", async () => {
  const turned = bones.map((bone, index) => ({
    ...bone,
    place: [0.3, 0.5 + index, -0.7],
    rotation: around([1, index, 2], 0.5 + index),
    lift: 0,
  }));
  const [skin] = (await openBuilt({ bones: () => turned })).listSkins();
  const matrices = skin?.getInverseBindMatrices();
  for (const [index, joint] of (skin?.listJoints() ?? []).entries()) {
    const back = matrices?.getElement(index, []) as number[];
    const place = joint.getWorldTranslation();
    // Обратная таблица переносит место кости в начало координат.
    const moved = [0, 1, 2].map((row) =>
      [...place, 1].reduce(
        (sum, value, column) => sum + value * (back[column * 4 + row] as number),
        0,
      ),
    );
    expect(moved).toEqual([0, 0, 0].map((value) => expect.closeTo(value, 5)));
  }
});

test("движение ведёт названную кость по своим ключам", async () => {
  const shift = { path: "translation", name: "leg", values: [0, 1, 2, 3, 4, 5] } as const;
  const motions = () => [turnMotion("Roll"), turnMotion("Step", shift)];
  const root = await openBuilt({ motions, bones: () => bones });
  const channels = root.listAnimations().map((motion) => motion.listChannels()[0]);
  expect(
    channels.map((channel) => [channel?.getTargetNode()?.getName(), channel?.getTargetPath()]),
  ).toEqual([
    ["root", "rotation"],
    ["leg", "translation"],
  ]);
  const values = channels.map((channel) => channel?.getSampler()?.getOutput());
  expect([values[0]?.getElement(0, []), values[0]?.getElement(1, [])]).toEqual([
    [0, 0, 0, 1],
    [1, 0, 0, 0],
  ]);
  expect([...(values[1]?.getArray() ?? [])]).toEqual([0, 1, 2, 3, 4, 5]);
});

test("нормали, раскладка и границы части записаны точно", async () => {
  const part = squarePart("Leaf", {
    points: [-1, 2, 3, 4, -5, 6, 0, 0, 9, 1, 1, -2],
    normals: [0, 0, 1, 1, 0, 0, 0, -1, 0, 0, 1, 0],
    uv: [0, 0.5, 1, 0, 0.25, 1, 0, 2],
  });
  const mesh = (await openBuilt({ parts: () => [part] })).listMeshes()[0]?.listPrimitives()[0];
  const valuesOf = (name: string) =>
    [0, 1, 2, 3].map((vertex) => mesh?.getAttribute(name)?.getElement(vertex, []));
  expect(valuesOf("NORMAL")).toEqual([
    [0, 0, 1],
    [1, 0, 0],
    [0, -1, 0],
    [0, 1, 0],
  ]);
  const near = (value: number) => expect.closeTo(value, 4);
  expect(valuesOf("TEXCOORD_0")).toEqual([
    [0, near(0.5)],
    [1, 0],
    [near(0.25), 1],
    [0, 1],
  ]);
  expect(mesh?.getAttribute("POSITION")?.getMin([])).toEqual([-1, -5, -2]);
  expect(mesh?.getAttribute("POSITION")?.getMax([])).toEqual([4, 2, 9]);
});

test("цвет, приметы окраса и вторая форма лежат в файле рядом с вершинами", async () => {
  const marks = Array.from({ length: 48 }, (_, mark) => (mark % 12) / 15);
  const part = squarePart("Fur", {
    colors: [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 2],
    marks,
    pointShifts: [0, 0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    normalShifts: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  });
  const primitive = (await openBuilt({ parts: () => [part] })).listMeshes()[0]?.listPrimitives()[0];
  const elementOf = (name: string, vertex: number) =>
    primitive?.getAttribute(name)?.getElement(vertex, []);
  expect(elementOf("COLOR_0", 1)).toEqual([0, 1, 0, 1]);
  expect(elementOf("COLOR_0", 3)).toEqual([1, 1, 1, 1]);
  const near = (...values: number[]) => values.map((value) => expect.closeTo(value / 15, 2));
  expect(elementOf("_MARKS_A", 1)).toEqual(near(0, 1, 2, 3));
  expect(elementOf("_MARKS_B", 2)).toEqual(near(4, 5, 6, 7));
  expect(elementOf("_MARKS_C", 3)).toEqual(near(8, 9, 10, 11));
  const [form] = primitive?.listTargets() ?? [];
  expect(form?.getAttribute("POSITION")?.getElement(0, [])).toEqual([0, 0.5, 0]);
  expect(form?.getAttribute("NORMAL")?.getElement(0, [])).toEqual([0, 0, 1]);
});

test("движения с одинаковыми ключами времени хранят их один раз", async () => {
  const motions = () => [
    turnMotion("Roll"),
    turnMotion("Spin"),
    turnMotion("Turn", { times: [0, 1] }),
  ];
  const times = (await openBuilt({ motions }))
    .listAnimations()
    .map((motion) => motion.listSamplers()[0]?.getInput());
  expect(times[0]).toBe(times[1]);
  expect([...(times[2]?.getArray() ?? [])]).toEqual([0, 1]);
});

test("вершину ведут не больше четырёх костей, а незаметные доли отброшены", async () => {
  const five = ["a", "b", "c", "d", "e"].map((name) => ({ ...(bones[0] as Bone), name }));
  const shares: [string, number][] = [
    ["a", 0.1],
    ["b", 0.3],
    ["c", 0.2],
    ["d", 0.15],
    ["e", 0.25],
    ["a", 0.001],
  ];
  const part = squarePart("Stone", { bones: [shares, shares, shares, shares] });
  const root = await openBuilt({ parts: () => [part], bones: () => five, motions: () => [] });
  const primitive = root.listMeshes()[0]?.listPrimitives()[0];
  const numbersOf = (name: string) => [...(primitive?.getAttribute(name)?.getArray() ?? [])];
  expect(numbersOf("JOINTS_0").slice(0, 4)).toEqual([1, 4, 2, 3]);
  expect(
    numbersOf("WEIGHTS_0")
      .slice(0, 4)
      .reduce((a, b) => a + b),
  ).toBe(255);
});

test("вершину, которую не ведёт ни одна кость, записать нельзя", async () => {
  const part = squarePart("Stone", { bones: [[], [], [], []] });
  await expect(openBuilt({ parts: () => [part] })).rejects.toThrow(
    "шаг «скелет»: вершину части Stone не ведёт ни одна кость",
  );
});

test("взятый со стороны файл отдаёт числа: доли переведены, а пропуски между ними не мешают", () => {
  const binary = Buffer.alloc(20);
  binary.writeInt16LE(32767, 4);
  binary.writeInt16LE(-32767, 12);
  binary.writeFloatLE(2.5, 16);
  const json = {
    nodes: [{ name: "root" }],
    animations: [],
    accessors: [
      { bufferView: 0, componentType: 5122, count: 2, normalized: true, type: "SCALAR" },
      { bufferView: 1, byteOffset: 4, componentType: 5126, count: 1, type: "SCALAR" },
    ],
    bufferViews: [{ byteOffset: 4, byteStride: 8 }, { byteOffset: 12 }],
  };
  const folder = createModelFolder();
  const path = `${folder.root}/rig.glb`;
  writeFileSync(path, joinGlb(json, binary));
  const source: SourceFile = readSourceFile(path);
  expect(source.json.nodes).toEqual([{ name: "root" }]);
  expect([...readNumbers(source, 0)]).toEqual([1, -1]);
  expect([...readNumbers(source, 1)]).toEqual([2.5]);
});
