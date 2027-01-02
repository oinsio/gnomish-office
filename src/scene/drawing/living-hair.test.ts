import { Bone, Matrix4, type Object3D, SkinnedMesh, Vector3 } from "three";
import { beforeAll, describe, expect, test } from "vitest";
import {
  appearanceOf,
  type HallGnome,
  openGnomeModels,
  setNamed,
  showGnome,
} from "../../../tests/fixtures/hall-gnome.ts";
import type { Limb } from "../catalog/hair-strands.ts";
import type { SceneModels } from "./model-files.ts";
import { nameInFile } from "./part-names.ts";

let models: SceneModels;
beforeAll(async () => {
  models = await openGnomeModels();
});

const crew = setNamed("gnomes").gnomes;
if (!crew?.strands) throw new Error("В наборе gnomes нет прядей");
const { strands } = crew;
const hanging = Object.keys(strands.hairdos);

const gnomeWith = (hairdo: string, motion = "Idle", model = "girl") =>
  showGnome(models, appearanceOf(model, { hairdo }), { motion });

/** Точки пряди от корня до кончика там, где они сейчас. */
function strandPoints(gnome: HallGnome, root: string): Vector3[] {
  const points: Vector3[] = [];
  let bone: Object3D | undefined = gnome.partNamed(root);
  while (bone instanceof Bone) {
    points.push(bone.getWorldPosition(new Vector3()));
    bone = bone.children[0];
  }
  return points;
}

/** Все пряди причёски гнома. */
const strandsOf = (gnome: HallGnome, hairdo: string) =>
  (strands.hairdos[hairdo] ?? []).map(({ root }) => strandPoints(gnome, root));

const lengthOf = (points: Vector3[]) =>
  points
    .slice(1)
    .reduce((total, point, index) => total + point.distanceTo(points[index] as Vector3), 0);

/** Длина каждой пряди в файле причёсок, умноженная на размер гнома в зале. */
function lengthsInFile(hairdo: string) {
  const shelf = models.shelves[1] as Object3D;
  const { scale } = setNamed("gnomes").passports.worker;
  return (strands.hairdos[hairdo] ?? []).map(({ root }) => {
    let length = 0;
    shelf.traverse((part) => {
      if (nameInFile(part) !== root) return;
      part.traverse((bone) => {
        if (bone !== part) length += bone.position.length();
      });
    });
    return length * scale;
  });
}

/** Насколько прядь сдвинулась с прошлого раза: самый большой сдвиг её точек. */
const shiftOf = (before: Vector3[], after: Vector3[]) =>
  Math.max(...before.map((point, index) => point.distanceTo(after[index] as Vector3)));

/** Округлые части тела там, где они сейчас. */
function limbsOf(gnome: HallGnome) {
  const body = gnome.partNamed("Gnome_Body");
  if (!(body instanceof SkinnedMesh)) throw new Error("У гнома нет тела");
  const { bones, boneInverses } = body.skeleton;
  const place = ({ bone, at }: Limb["from"]) => {
    const index = bones.findIndex((known) => nameInFile(known) === bone);
    const moved = new Matrix4().multiplyMatrices(
      (bones[index] as Bone).matrixWorld,
      boneInverses[index] as Matrix4,
    );
    return { point: new Vector3(...at).applyMatrix4(moved), size: moved.getMaxScaleOnAxis() };
  };
  return strands.body.map(({ from, to, radius, arm }) => {
    const [start, end] = [place(from), place(to)];
    return { from: start.point, to: end.point, radius: radius * start.size, arm };
  });
}

/** Насколько глубоко середина пряди вошла в тело. Корень растёт из самой головы, его не считаем. */
function depthIn(points: Vector3[], limbs: ReturnType<typeof limbsOf>): number {
  const nearest = new Vector3();
  const depths = points.slice(1).flatMap((point) =>
    limbs.map(({ from, to, radius }) => {
      const along = to.clone().sub(from);
      const share = point.clone().sub(from).dot(along) / (along.lengthSq() || 1);
      nearest.copy(from).addScaledVector(along, Math.min(1, Math.max(0, share)));
      return radius - point.distanceTo(nearest);
    }),
  );
  return Math.max(0, ...depths);
}
/** Меньше двух миллиметров человек не увидит. */
const unseen = 0.002;

describe("Пряди висят и идут за головой", () => {
  // Scenario: scene/living-hair / Коса висит вниз
  test("Коса висит вниз", () => {
    const gnome = gnomeWith("braids");
    gnome.live(3);
    for (const points of strandsOf(gnome, "braids")) {
      expect(points.at(-1)?.y).toBeLessThan((points[0]?.y ?? 0) - 0.1);
    }
  });

  // Scenario: scene/living-hair / Коса висит вниз
  test.each(hanging)("Причёска %s: длина каждой пряди как в файле", (hairdo) => {
    const gnome = gnomeWith(hairdo, "Walking_A");
    gnome.live(1);
    const lengths = strandsOf(gnome, hairdo).map(lengthOf);
    expect(lengths.length).toBeGreaterThan(0);
    for (const [index, length] of lengthsInFile(hairdo).entries()) {
      expect(lengths[index]).toBeCloseTo(length, 4);
    }
  });

  const pace = 2.8;
  // Scenario: scene/living-hair / Хвост идёт за головой
  test.each([1 / 30, 1 / 60, 1 / 120])("Хвост идёт за головой: кадр длится %d", (frame) => {
    const gnome = gnomeWith("high");
    gnome.live(1, frame);
    const rootFromHead = () => {
      const [root] = strandPoints(gnome, "tail.0");
      return (root as Vector3).distanceTo(gnome.placeOf("head"));
    };
    const still = rootFromHead();
    const tipBehind = () => {
      const points = strandPoints(gnome, "tail.0");
      return gnome.placeOf("head").z - (points.at(-1)?.z ?? 0);
    };
    const hung = tipBehind();
    let mostBehind = hung;
    gnome.live(2, frame, (at) => {
      mostBehind = Math.max(mostBehind, tipBehind());
      return { position: { x: 0, z: at * pace } };
    });
    expect(rootFromHead()).toBeCloseTo(still, 5);
    expect(mostBehind).toBeGreaterThan(hung + 0.01);
    gnome.live(1, frame);
    expect(rootFromHead()).toBeCloseTo(still, 5);
    // Гном дышит, поэтому хвост сравниваем с хвостом того, кто всё это время стоял.
    const calm = gnomeWith("high");
    calm.live(4, frame);
    const apart = () => {
      const beside = strandPoints(calm, "tail.0");
      return strandPoints(gnome, "tail.0").map((point, index) =>
        point.sub(beside[index] as Vector3),
      );
    };
    const before = apart();
    gnome.next({}, frame);
    calm.next({}, frame);
    expect(shiftOf(before, apart())).toBeLessThan(0.001);
  });

  // Scenario: scene/living-hair / Короткая причёска не считается
  test.each([
    ["boy", "flame"],
    ["boy", "tousled"],
    ["boy", "swept"],
    ["boy", "wave"],
    ["boy", "crop"],
    ["boy", "topknot"],
    ["girl", "bun"],
  ])("Короткая причёска не считается: %s, %s", (model, hairdo) => {
    const gnome = gnomeWith(hairdo, "Walking_A", model);
    gnome.live(0.1);
    const roots = Object.values(strands.hairdos).flatMap((list) => list.map(({ root }) => root));
    expect(gnome.visibleParts("Hair-")).toContain(`Hair-${hairdo}`);
    expect(roots.filter((root) => gnome.partNamed(root))).toEqual([]);
  });
});

describe("Пряди не проходят сквозь тело", () => {
  // Scenario: scene/living-hair / Локон лежит на груди
  test("Локон лежит на груди", () => {
    const gnome = gnomeWith("loose");
    gnome.live(3);
    for (const points of strandsOf(gnome, "loose")) {
      expect(depthIn(points, limbsOf(gnome))).toBeLessThan(unseen);
    }
  });

  const { passports } = setNamed("gnomes");
  const motions = [
    ...new Set(
      [passports.worker, passports.judge, passports.arbiter].flatMap((passport) =>
        Object.values(passport.motions).flatMap((list) => list.map(({ motion }) => motion)),
      ),
    ),
  ];

  // Scenario: scene/living-hair / Локон лежит на груди
  // Scenario: scene/living-hair / Рука отодвигает косу
  test.each(hanging)("Причёска %s в каждом движении не входит в тело", (hairdo) => {
    const deepest = motions.map((motion) => {
      const gnome = gnomeWith(hairdo, motion);
      let depth = 0;
      for (let frame = 0; frame < 150; frame += 1) {
        gnome.next({}, 1 / 30);
        const limbs = limbsOf(gnome);
        depth = Math.max(
          depth,
          ...strandsOf(gnome, hairdo).map((points) => depthIn(points, limbs)),
        );
      }
      return { motion, depth: Math.round(depth * 1000) };
    });
    expect(deepest.filter(({ depth }) => depth > 2)).toEqual([]);
  });

  // Scenario: scene/living-hair / Рука отодвигает косу
  test("Рука отодвигает косу, а через 2 секунды коса снова лежит на груди", () => {
    const dressed = appearanceOf("girl", { hairdo: "braids", shirt: "vest", apron: "measure" });
    const gnome = showGnome(models, dressed, { role: "judge" });
    const calm = showGnome(models, dressed, { role: "judge" });
    gnome.live(1);
    let pushed = 0;
    for (let frame = 0; frame < 100; frame += 1) {
      gnome.next({ action: "refuse" });
      const [braid] = strandsOf(gnome, "braids") as [Vector3[]];
      pushed = Math.max(pushed, shiftOf(strandsOf(calm, "braids")[0] as Vector3[], braid));
      expect(depthIn(braid, limbsOf(gnome))).toBeLessThan(unseen);
    }
    expect(pushed).toBeGreaterThan(0.1);
    gnome.next({ action: "stand" });
    gnome.live(2);
    calm.live(2);
    const [back, lying] = [gnome, calm].map((each) => strandsOf(each, "braids")[0]) as [
      Vector3[],
      Vector3[],
    ];
    // Вбок коса возвращается медленно, поэтому до прежнего места остаётся несколько сантиметров.
    expect(shiftOf(back, lying)).toBeLessThan(pushed / 2);
    expect(back.at(-1)?.y).toBeCloseTo(lying.at(-1)?.y ?? 0, 1);
    expect(back.at(-1)?.z).toBeCloseTo(lying.at(-1)?.z ?? 0, 1);
  });
});

describe("Гнома переставили", () => {
  /** Точки пряди относительно головы: так видно, висит она спокойно или тянется. */
  const fromHead = (gnome: HallGnome, root: string) => {
    const head = gnome.placeOf("head");
    return strandPoints(gnome, root).map((point) => point.sub(head));
  };
  /** Насколько прядь не похожа на прядь гнома, который никуда не двигался. */
  const awayFromCalm = (gnome: HallGnome, calm: HallGnome, root: string) =>
    shiftOf(fromHead(calm, root), fromHead(gnome, root));

  /** Показывает двух гномов. Один стоит, а другой в последнем кадре оказался дальше на столько метров. */
  function moveOnce(hairdo: string, root: string, move: { z: number; seconds: number }) {
    const gnome = gnomeWith(hairdo);
    const calm = gnomeWith(hairdo);
    gnome.live(1);
    calm.live(1);
    calm.rest();
    gnome.next({ position: { x: 0, z: move.z } }, 0.1, move.seconds);
    calm.next({}, 0.1, move.seconds);
    return { gnome, calm, away: awayFromCalm(gnome, calm, root) };
  }
  const nothing = 0.00001;

  // Scenario: scene/living-hair / Гном сразу оказался на месте
  test("Гном сразу оказался на месте: хвост висит вниз и неподвижен", () => {
    const { gnome, calm, away } = moveOnce("low", "low.0", { z: 12, seconds: 0.1 });
    expect(away).toBeLessThan(nothing);
    const points = strandPoints(gnome, "low.0");
    expect(points.at(-1)?.y).toBeLessThan(points[0]?.y ?? 0);
    gnome.live(0.5);
    calm.live(0.5);
    expect(awayFromCalm(gnome, calm, "low.0")).toBeLessThan(nothing);
  });

  // Scenario: scene/living-hair / Гном сразу оказался на месте
  test("Скорость 8 метров в секунду: прядь качается", () => {
    const { away } = moveOnce("high", "tail.0", { z: 1, seconds: 0.125 });
    expect(away).toBeGreaterThan(0.01);
  });

  // Scenario: scene/living-hair / Гном сразу оказался на месте
  test("Скорость чуть больше 8 метров в секунду: прядь сразу в покое", () => {
    const { away } = moveOnce("high", "tail.0", { z: 1.01, seconds: 0.125 });
    expect(away).toBeLessThan(nothing);
  });

  // Scenario: scene/living-hair / Гном сразу оказался на месте
  test.each([
    ["немного: прядь качается", 0.5, 0.005, 1],
    ["почти кругом: прядь сразу в покое", 3, 0, nothing],
  ])("Гном за кадр повернулся %s", (_case, turn, least, most) => {
    const gnome = gnomeWith("high");
    const calm = gnomeWith("high");
    gnome.live(1);
    calm.live(1);
    gnome.next({ turn });
    calm.rest();
    calm.next({ turn });
    const away = awayFromCalm(gnome, calm, "tail.0");
    expect(away).toBeGreaterThanOrEqual(least);
    expect(away).toBeLessThan(most);
  });

  // Scenario: scene/living-hair / Страницу снова открыли
  test("Кадр ровно в 1 секунду считается обычным образом", () => {
    const { away } = moveOnce("high", "tail.0", { z: 7, seconds: 1 });
    expect(away).toBeGreaterThan(0.0005);
  });

  // Scenario: scene/living-hair / Страницу снова открыли
  test.each([1.01, 60])("Кадр длился %d секунды: хвост висит спокойно", (seconds) => {
    const { gnome, away } = moveOnce("high", "tail.0", { z: 2, seconds });
    expect(away).toBeLessThan(nothing);
    const points = strandPoints(gnome, "tail.0");
    expect(points.at(-1)?.y).toBeLessThan(points[0]?.y ?? 0);
    expect(lengthOf(points)).toBeCloseTo(lengthsInFile("high")[0] ?? 0, 4);
  });

  // Scenario: scene/living-hair / Страницу снова открыли
  test("Кадр длиной 0: прядь не сдвинулась", () => {
    const gnome = gnomeWith("high");
    gnome.live(0.5, 1 / 60, (at) => ({ position: { x: 0, z: at } }));
    const before = strandPoints(gnome, "tail.0");
    gnome.next({}, 0);
    expect(shiftOf(before, strandPoints(gnome, "tail.0"))).toBe(0);
  });
});
