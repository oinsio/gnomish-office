import {
  type Camera,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import type { StationLabelColors } from "../look/scene-look.ts";
import type { Area, FloorPlan } from "../plan/floor-plan.ts";
import { Turn } from "../plan/placement.ts";
import type { StationLabel, StationLabelStyle } from "../scene-order.ts";
import { labelPictures } from "./station-label-styles.ts";

/** Как выглядят подписи: вид задаёт набор моделей, а цвета тема. */
type LabelsLook = { style: StationLabelStyle; colors: StationLabelColors };

/** Подпись чуть выше пола, иначе они просвечивают друг через друга. */
const aboveFloor = 0.02;
/** Светящаяся рамка вокруг подписи, в метрах. */
const outlineWidth = 0.1;

/** Прямоугольник с серединой в начале координат. */
function rectangle(width: number, height: number): Shape {
  const [x, y] = [width / 2, height / 2];
  return new Shape().moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y).closePath();
}

function buildOutline(width: number, depth: number) {
  const frame = rectangle(width + 2 * outlineWidth, depth + 2 * outlineWidth);
  frame.holes.push(rectangle(width, depth));
  const outline = new Mesh(
    new ShapeGeometry(frame).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
  );
  // Щелчок мимо подписи по обводке этап не выбирает.
  outline.raycast = () => undefined;
  outline.name = "outline";
  outline.visible = false;
  return outline;
}

/** Подпись одного участка: плоскость с текстом и её обводка. */
function buildLabel(label: StationLabel, place: Area, look: LabelsLook, floorHeight: number) {
  const room = { width: place.width - 2 * outlineWidth, depth: place.depth };
  const { texture, width, material } = labelPictures[look.style](label, room, look.colors);
  const plate = new Mesh(
    new PlaneGeometry(width, place.depth).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ map: texture, roughness: 0.9, ...material }),
  );
  plate.receiveShadow = true;
  plate.name = `label ${label.name}`;
  plate.position.set(place.x, floorHeight + aboveFloor, place.z);
  const outline = buildOutline(width, place.depth);
  plate.add(outline);

  function remove() {
    texture.dispose();
    for (const { geometry, material } of [plate, outline]) {
      geometry.dispose();
      material.dispose();
    }
  }
  return { plate, outline, remove };
}

/** Взгляд с таким или меньшим наклоном к оси зала идёт точно вдоль стен или точно вниз. */
const straightLook = 0.001;

/** Как повернуть подпись, чтобы человек читал её слева направо. Сбоку она лежит как лежала. */
function turnTowards(camera: Camera, turn: number): number {
  const { x, z } = camera.getWorldDirection(new Vector3());
  if (Math.abs(z) > straightLook) return z > 0 ? Turn.toFar : Turn.toNear;
  const looksDown = Math.abs(x) <= straightLook;
  return looksDown ? Turn.toNear : turn;
}

export type StationLabels = {
  group: Group;
  /** Подписи по названиям этапов. */
  plates: ReadonlyMap<string, Object3D>;
  outline: (stage: string | undefined) => void;
  faceCamera: (camera: Camera) => void;
  remove: () => void;
};

// Requirement: scene/workshop-hall / Подпись участка
/** Кладёт подписи на пол участков. Подписи идут в порядке участков. */
export function drawStationLabels(
  stations: FloorPlan["stations"],
  labels: readonly StationLabel[],
  look: LabelsLook,
  floorHeight: number,
): StationLabels {
  const group = new Group();
  let turn: number = Turn.toNear;
  const drawn = new Map(
    labels.flatMap((label, index) => {
      const place = stations[index]?.label;
      return place ? [[label.name, buildLabel(label, place, look, floorHeight)] as const] : [];
    }),
  );
  for (const { plate } of drawn.values()) group.add(plate);

  /** Обводит подпись этого участка и убирает обводку с остальных. */
  function outline(stage: string | undefined) {
    for (const [name, label] of drawn) label.outline.visible = name === stage;
  }

  /** Поворачивает подписи низом к той стене, с чьей стороны смотрит человек. */
  function faceCamera(camera: Camera) {
    turn = turnTowards(camera, turn);
    for (const { plate } of drawn.values()) plate.rotation.y = turn;
  }

  function remove() {
    for (const label of drawn.values()) label.remove();
    group.removeFromParent();
  }
  const plates = new Map(Array.from(drawn, ([name, { plate }]) => [name, plate]));
  return { group, plates, outline, faceCamera, remove };
}
