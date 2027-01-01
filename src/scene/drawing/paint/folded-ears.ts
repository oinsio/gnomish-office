import { type BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import type { CoatPainting } from "../../catalog/coat-paint.ts";

type Ear = CoatPainting["ear"];

/** С какой высоты ухо кёрла заворачивается и на какой угол завёрнут кончик. */
const fold = { from: 0.15, angle: 2.2, lowest: 0.02 };
/** Во сколько раз ухо кёрла выше и шире к верху. */
const larger = { tall: 1.3, broad: 1.45 };
/** Насколько раньше середины заворачиваются края. Поэтому верх у завёрнутого уха круглый. */
const dome = 9;
/** Какие точки рядом с ухом считаются ухом: доля ширины и толщина. */
const around = { width: 1.2, depth: 0.1 };
/** Ближе к центру сгиба ухо не сжимается. */
const thinnest = 0.8;

/** Оси левого уха: вправо, вверх к кончику и наружу из раковины. */
function axesOf({ face, up }: Ear) {
  const out = new Vector3(...face).normalize();
  const right = new Vector3(...up).cross(out).normalize();
  return { right, tip: out.clone().cross(right), out };
}
type Axes = ReturnType<typeof axesOf>;

/** Точка или направление в осях уха и обратно. */
const toEar = (point: Vector3, { right, tip, out }: Axes) =>
  new Vector3(point.dot(right), point.dot(tip), point.dot(out));
const fromEar = ({ x, y, z }: Vector3, { right, tip, out }: Axes) =>
  new Vector3().addScaledVector(right, x).addScaledVector(tip, y).addScaledVector(out, z);

const isInEar = ({ x, y, z }: Vector3, { width }: Ear) =>
  y > 0 && Math.abs(x) < width * around.width && Math.abs(z) < around.depth;

/** Кладёт точку и направление её поверхности на дугу, которая уходит назад. */
function foldPoint(at: Vector3, facing: Vector3, radius: number) {
  const { x, y, z } = at;
  const height = y * larger.tall;
  const from = Math.max(fold.lowest, fold.from - dome * x * x);
  const angle = Math.max(0, height - from) / radius;
  const reach = radius + Math.max(z, -radius * thinnest);
  const spread = Math.min(1, height / (fold.from + radius)) ** 2;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  at.set(
    x * (1 + (larger.broad - 1) * spread),
    Math.min(height, from) + reach * sin,
    reach * cos - radius,
  );
  facing.set(facing.x, facing.y * cos + facing.z * sin, facing.z * cos - facing.y * sin);
}

// Requirement: scene/kitten-coats / Кёрл
/** Копия частей котёнка с завёрнутыми ушами. Второе ухо зеркально первому. */
export function foldEars(geometry: BufferGeometry, ear: Ear): BufferGeometry {
  const axes = axesOf(ear);
  const root = new Vector3(...ear.at);
  const radius = (ear.length * larger.tall - fold.from) / fold.angle;
  const folded = geometry.clone();
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const points: number[] = [];
  const facings: number[] = [];
  const mirror = new Vector3(1, 1, 1);
  for (let index = 0; index < positions.count; index += 1) {
    const point = new Vector3().fromBufferAttribute(positions, index);
    const normal = new Vector3().fromBufferAttribute(normals, index);
    mirror.x = point.x < 0 ? -1 : 1;
    const at = toEar(point.clone().multiply(mirror).sub(root), axes);
    if (isInEar(at, ear)) {
      const facing = toEar(normal.multiply(mirror), axes);
      foldPoint(at, facing, radius);
      point.copy(fromEar(at, axes)).add(root).multiply(mirror);
      normal.copy(fromEar(facing, axes)).multiply(mirror);
    }
    points.push(...point);
    facings.push(...normal);
  }
  folded.setAttribute("position", new Float32BufferAttribute(points, positions.itemSize));
  folded.setAttribute("normal", new Float32BufferAttribute(facings, normals.itemSize));
  return folded;
}
