import { AnimationClip, Group, NumberKeyframeTrack, Object3D } from "three";
import { describe, expect, test } from "vitest";
import type { ActorPassport } from "../catalog/model-passport.ts";
import type { ShownCharacter } from "../movement/crew.ts";
import type { Action } from "../roles.ts";
import { createActor } from "./actor-drawing.ts";

/** Движение, которое за секунду ведёт тело к этой высоте. */
const clip = (name: string, height: number) =>
  new AnimationClip(name, 1, [
    new NumberKeyframeTrack("body.position[y]", [0, 1], [height, height]),
  ]);

/** Модель с телом и молотком. Загрузчик убрал точку из имени молотка. */
function modelOf(...animations: AnimationClip[]) {
  const scene = new Group();
  const body = new Object3D();
  body.name = "body";
  const hammer = new Object3D();
  hammer.name = "toolhammer";
  hammer.userData.name = "tool.hammer";
  scene.add(body, hammer);
  return { scene, animations };
}

const passportOf = (motions: ActorPassport["motions"]) =>
  ({ file: "worker.glb", license: "own", scale: 0.5, motions }) as ActorPassport;

const gnomeWith = (action: Action): ShownCharacter => ({
  id: 1,
  role: "worker",
  coat: undefined,
  appearance: undefined,
  support: undefined,
  position: { x: 2, z: 3 },
  turn: 1,
  action,
  cube: undefined,
});

describe("Гном в зале", () => {
  // Scenario: scene/model-actions / Инструмент виден только во время работы
  test("Инструмент с точкой в имени виден только во время своего движения", () => {
    const model = modelOf(clip("Idle", 1), clip("Hammering", 2));
    const passport = passportOf({
      stand: [{ motion: "Idle" }],
      workAtBench: [{ motion: "Hammering", part: "tool.hammer" }],
    });
    const actor = createActor(model, passport, () => 0);
    const hammer = actor.body.getObjectByName("toolhammer");
    actor.show(gnomeWith("stand"), 0, 0);
    expect(hammer?.visible).toBe(false);
    actor.show(gnomeWith("workAtBench"), 0, 0.1);
    expect(hammer?.visible).toBe(true);
    actor.show(gnomeWith("stand"), 0, 0.1);
    expect(hammer?.visible).toBe(false);
  });

  // Scenario: scene/model-actions / Гном меняет инструмент
  test("Движение плавно сменяет другое и доходит до своей позы", () => {
    const model = modelOf(clip("Idle", 1), clip("Walking", 2));
    const passport = passportOf({ stand: [{ motion: "Idle" }], walk: [{ motion: "Walking" }] });
    const actor = createActor(model, passport, () => 0);
    const height = () => actor.body.getObjectByName("body")?.position.y;
    actor.show(gnomeWith("stand"), 0, 0.1);
    expect(height()).toBeCloseTo(1);
    actor.show(gnomeWith("walk"), 0, 0.1);
    expect(height()).toBeCloseTo(1.5);
    actor.show(gnomeWith("walk"), 0, 0.2);
    expect(height()).toBeCloseTo(2);
  });

  // Scenario: scene/model-actions / У модели нет ни одного движения
  test("Без движений гном всё равно стоит на своём месте", () => {
    const actor = createActor(modelOf(), passportOf({}), () => 0);
    actor.show(gnomeWith("walk"), 0, 0.1);
    expect(actor.body.position).toMatchObject({ x: 2, y: 0, z: 3 });
    expect(actor.body.scale.x).toBe(0.5);
  });

  // Scenario: scene/checkers / Котёнок запрыгивает на верстак
  test("Персонаж стоит на названной высоте", () => {
    const actor = createActor(modelOf(), passportOf({}), () => 0);
    actor.show(gnomeWith("stand"), 0.8, 0.1);
    expect(actor.body.position).toMatchObject({ x: 2, y: 0.8, z: 3 });
  });

  // Scenario: scene/model-actions / У модели нет частей группы
  test("У модели есть только одна часть группы: она видна, когда названа, и не видна иначе", () => {
    const passport = {
      ...passportOf({
        stand: [{ motion: "Idle" }],
        approve: [{ motion: "Approve", parts: { mouth: "tool.hammer" } }],
      }),
      switches: { mouth: ["Gnome_Mouth", "tool.hammer"] },
    };
    const actor = createActor(modelOf(clip("Idle", 1), clip("Approve", 2)), passport, () => 0);
    const hammer = actor.body.getObjectByName("toolhammer");
    actor.show(gnomeWith("approve"), 0, 0.5);
    expect(hammer?.visible).toBe(true);
    expect(actor.body.getObjectByName("body")?.position.y).toBeCloseTo(2);
    actor.show(gnomeWith("stand"), 0, 0.1);
    expect(hammer?.visible).toBe(false);
  });

  // Requirement: scene/model-actions / Движения гномов и котёнка проекта
  test("Паспорт назвал скорость движения: оно идёт быстрее", () => {
    const rising = new AnimationClip("Walk", 1, [
      new NumberKeyframeTrack("body.position[y]", [0, 1], [0, 1]),
    ]);
    const passport = passportOf({ walk: [{ motion: "Walk", rate: 1.5 }] });
    const actor = createActor(modelOf(rising), passport, () => 0);
    actor.show(gnomeWith("walk"), 0, 0.5);
    expect(actor.body.getObjectByName("body")?.position.y).toBeCloseTo(0.75);
  });
});
