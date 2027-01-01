import {
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  type Group,
  type Material,
  MathUtils,
  type MeshStandardMaterial,
  type Object3D,
  SkinnedMesh,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { type CoatPaint, type CoatPainting, firstEyes } from "../catalog/coat-paint.ts";
import type { Coat } from "../catalog/model-passport.ts";
import { brightest, type Rgb } from "./paint/colors.ts";
import { foldEars } from "./paint/folded-ears.ts";
import { createFurColor, type FurMarks, markCount } from "./paint/fur-color.ts";
import { type Pixels, readPixels, replaceTexture, sizeOf, wholeOf } from "./paint/pixels.ts";
import { showCell } from "./paint/sheet-cell.ts";
import { findBone, nameInFile } from "./part-names.ts";

type Part = SkinnedMesh<BufferGeometry, MeshStandardMaterial>;
const isPart = (part: Object3D): part is Part => part instanceof SkinnedMesh;

/** Приметы лежат на одной картинке клетками, по четыре в ряд. */
const marksInRow = 4;
const markRows = markCount / marksInRow;
/** Такая яркость картинки шерсти считается обычной. */
const usualLight = 196;
const channels = 4;
/** Рисунок пряди затемняет цвет. Без этой прибавки пряди были бы темнее мордочки. */
const strandGlow = 1.5;
/** В этих свойствах точек прядей лежат приметы, по четыре в каждом. */
const markAttributes = ["_marks_a", "_marks_b", "_marks_c"];

/** Одно число на каждую точку картинки шерсти. */
type Sheet = Uint8ClampedArray;

function findMarkPicture({ emissiveMap }: MeshStandardMaterial): Texture {
  if (!emissiveMap) throw new Error("В модели котёнка нет картинки с приметами шерсти");
  return emissiveMap;
}

/** Картинки примет по одной на примету. Размер у них как у картинки шерсти. */
function readMarks(material: MeshStandardMaterial, size: Pixels): Sheet[] {
  const picture = findMarkPicture(material);
  const cell = sizeOf(picture).height / markRows;
  return Array.from({ length: markCount }, (_mark, index) => {
    const { data } = readPixels(picture, size, {
      x: (index % marksInRow) * cell,
      y: Math.floor(index / marksInRow) * cell,
      width: cell,
      height: cell,
    });
    const sheet = new Uint8ClampedArray(data.length / channels);
    for (let point = 0; point < sheet.length; point += 1)
      sheet[point] = data[point * channels] ?? 0;
    return sheet;
  });
}

const knownMarks = new WeakMap<Material, Sheet[]>();

/** Приметы у всех окрасов одни, поэтому картинки читаются один раз. */
function findMarks(material: MeshStandardMaterial, size: Pixels): Sheet[] {
  const sheets = knownMarks.get(material) ?? readMarks(material, size);
  knownMarks.set(material, sheets);
  return sheets;
}

/** Красит точки картинки шерсти. Их миллионы, поэтому здесь обычный счёт и ни одного нового объекта. */
function paintPoints({ data }: Pixels, sheets: readonly Sheet[], paint: CoatPaint) {
  const colorOf = createFurColor(paint);
  const own: Rgb = [0, 0, 0];
  const point = { marks: sheets.map(() => 0), light: 1, own };
  for (let at = 0; at < data.length; at += channels) {
    for (let index = 0; index < sheets.length; index += 1) {
      point.marks[index] = (sheets[index]?.[at / channels] ?? 0) / brightest;
    }
    for (let index = 0; index < own.length; index += 1) own[index] = data[at + index] ?? 0;
    point.light = own[1] / usualLight;
    const color = colorOf(point);
    for (let index = 0; index < color.length; index += 1) data[at + index] = color[index] ?? 0;
  }
}

/**
 * Картинка шерсти нужна не подробнее картинок примет. Глаз разницы не видит, потому что рисунок шерсти
 * дают пряди, а красить точек приходится вчетверо меньше.
 */
function peltSize(map: Texture, marks: Texture) {
  const own = sizeOf(map);
  const side = sizeOf(marks).height / markRows;
  return { width: Math.min(own.width, side), height: Math.min(own.height, side) };
}

/** Картинка шерсти в этом окрасе. */
function paintPelt(material: MeshStandardMaterial, paint: CoatPaint): MeshStandardMaterial {
  const { map } = material;
  if (!map) throw new Error("В модели котёнка нет картинки шерсти");
  const pixels = readPixels(map, peltSize(map, findMarkPicture(material)), wholeOf(sizeOf(map)));
  paintPoints(pixels, findMarks(material, pixels), paint);
  const painted = material.clone();
  painted.map = replaceTexture(map, pixels);
  painted.emissiveMap = null;
  return painted;
}

/** Каждая прядь одноцветная, поэтому граница пятна получается рваной, как у настоящей шерсти. */
function paintStrands(geometry: BufferGeometry, paint: CoatPaint): BufferGeometry {
  const sheets = markAttributes.map((name) => geometry.getAttribute(name));
  const glow = geometry.getAttribute("color");
  const colorOf = createFurColor(paint);
  const marks: FurMarks = [];
  const colors: number[] = [];
  for (let point = 0; point < glow.count; point += 1) {
    for (let index = 0; index < markCount; index += 1) {
      const sheet = sheets[Math.floor(index / marksInRow)];
      marks[index] = sheet?.getComponent(point, index % marksInRow) ?? 0;
    }
    const [red, green, blue] = colorOf({ marks, light: 1 });
    const color = new Color().setRGB(
      red / brightest,
      green / brightest,
      blue / brightest,
      SRGBColorSpace,
    );
    colors.push(...color.multiplyScalar(glow.getX(point) * strandGlow));
  }
  const painted = geometry.clone();
  painted.setAttribute("color", new Float32BufferAttribute(colors, new Vector3().toArray().length));
  for (const name of markAttributes) painted.deleteAttribute(name);
  return painted;
}

/** Красит одну часть котёнка. */
function paintPart(part: Part, paint: CoatPaint, painting: CoatPainting) {
  const { materials, eyeSheet, curlTail, ear } = painting;
  const { name } = part.material;
  const hasFur = name === materials.pelt || name === materials.strands;
  if (paint.curl && hasFur && nameInFile(part) !== curlTail) {
    part.geometry = foldEars(part.geometry, ear);
  }
  if (name === materials.pelt) part.material = paintPelt(part.material, paint);
  if (name === materials.strands) part.geometry = paintStrands(part.geometry, paint);
  if (name === materials.eyes) {
    const eyes = paint.eyes ?? firstEyes(eyeSheet);
    part.material = showCell(part.material, { sheet: eyeSheet, name: eyes });
  }
}

/** Модель котёнка в этой краске. Исходная модель остаётся какой была. */
export function paintKitten(model: Group, paint: CoatPaint, painting: CoatPainting): Group {
  const painted = clone(model) as Group;
  const hiddenTail = paint.curl ? painting.plainTail : painting.curlTail;
  painted.traverse((part) => {
    if (!isPart(part)) return;
    if (nameInFile(part) === hiddenTail) part.visible = false;
    else paintPart(part, paint, painting);
  });
  return painted;
}

const ready = new WeakMap<Coat, Group>();

/** Модель окраса. Краска рисуется один раз, поэтому второй такой же котёнок появляется сразу. */
export function findPaintedKitten(model: Group, coat: Coat, painting: CoatPainting | undefined) {
  if (!coat.paint || !painting) return model;
  const painted = ready.get(coat) ?? paintKitten(model, coat.paint, painting);
  ready.set(coat, painted);
  return painted;
}

/** С какого подъёма хвоста пряди начинают раскрываться и на каком раскрыты совсем. */
const fan = { from: 0.1, whole: 0.7 };

/** Раскрывает пушистый хвост, когда он поднят: пряди отгибаются в стороны, как листья пальмы. */
export function createTailFan(body: Object3D, { curlTail, tailBones }: CoatPainting) {
  const tail = body.getObjectByName(curlTail);
  if (!tail || !isPart(tail) || !tail.visible) return undefined;
  const [low, high] = tailBones.map((name) => findBone(tail.skeleton, name));
  const start = new Vector3();
  const end = new Vector3();
  return () => {
    low?.getWorldPosition(start);
    high?.getWorldPosition(end);
    const raised = end.sub(start).normalize().y;
    if (tail.morphTargetInfluences) {
      tail.morphTargetInfluences[0] = MathUtils.smoothstep(raised, fan.from, fan.whole);
    }
  };
}
