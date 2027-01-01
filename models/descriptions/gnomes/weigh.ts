import { mix, step } from "../../build/geometry/numbers.ts";
import type { BoneShare, Vector } from "../../build/model-description.ts";
import type { WeighPiece } from "../../build/part-list.ts";
import { beardBones, hemShares, TOOL_LOOPS_HEIGHT } from "../motions/soft-bones.ts";
import type { GnomeKind } from "./kinds.ts";
import { beardRingName, faceName, measuringToolsName } from "./piece-names.ts";

const { abs, max } = Math;

/** Окончание имени кости, у которой есть пара. */
type Side = ".l" | ".r";

/** Туловище: грудь, таз и то, что между ними. */
function torsoBones([, y]: Vector): BoneShare[] {
  const chest = step(1.0, 1.16, y);
  const hips = step(1.0, 0.87, y);
  return [
    ["chest", chest],
    ["hips", hips],
    ["spine", 1 - chest - hips],
  ];
}

/** Голова. Шею снизу понемногу начинает вести грудь. */
function headBones(piece: string, [x, y, z]: Vector): BoneShare[] {
  const head =
    piece === faceName ? step(1.32, 1.43, y + max(0, z - 0.05) * 1.3 + max(0, abs(x) - 0.12)) : 1;
  return [
    ["head", head],
    ["chest", 1 - head],
  ];
}

function bootBones([, y, z]: Vector, side: Side): BoneShare[] {
  const foot = step(0.29, 0.2, y);
  const toes = step(0.1, 0.2, z) * foot;
  return [
    [`lowerleg${side}`, 1 - foot],
    [`foot${side}`, foot - toes],
    [`toes${side}`, toes],
  ];
}

/** Лежит ли кусок на подоле. */
const isOnSkirt = (piece: string, node: string, y: number) =>
  piece === measuringToolsName ||
  /юбка/.test(piece) ||
  (/^Apron/.test(node) && /заклёпки|окантовка/.test(piece) && y < 0.93);

/**
 * Подол ведут свои кости, и всё, что на нём лежит, идёт за ними: кайма, заклёпки и петли. Мерные
 * инструменты висят в петлях, поэтому берут доли с их высоты.
 */
function skirtBones(piece: string, [x, y]: Vector): BoneShare[] {
  const [left, right, hips] = hemShares(x, piece === measuringToolsName ? TOOL_LOOPS_HEIGHT : y);
  return [
    ["apron.l", left],
    ["apron.r", right],
    ["hips", hips],
  ];
}

/**
 * Рука поворачивает только то, что лежит снаружи от проймы, иначе подмышка заходит в бок. Живот деда
 * шире проймы, но рука его не тянет, поэтому у него ниже подмышки её вес пропадает. У остальных от
 * этого на боках вмятины.
 */
function shirtBones(node: string, point: Vector, side: Side): BoneShare[] {
  const [x, y] = point;
  const outside = step(-0.035, 0.085, (abs(x) - 0.225) * 0.958 + (y - 1.16) * 0.287);
  const arm = outside * (/-elder$/.test(node) ? step(1.1, 1.18, y) : 1);
  return [
    [`upperarm${side}`, arm],
    ...torsoBones(point).map(([bone, share]): BoneShare => [bone, share * (1 - arm)]),
  ];
}

/** Всё, что ниже локтя, ведёт предплечье. Гнётся только запястье. */
function forearmBones([x]: Vector, side: Side): BoneShare[] {
  const hand = step(0.755, 0.815, abs(x));
  return [
    [`lowerarm${side}`, 1 - hand],
    [`hand${side}`, hand],
  ];
}

function trouserBones([x, y]: Vector): BoneShare[] {
  const legs = step(0.93, 0.8, y);
  const shin = step(0.56, 0.44, y);
  // У паха ноги делят ткань резко, а выше плавно.
  const seam = mix(0.006, 0.05, step(0.72, 0.84, y));
  const left = step(-seam, seam, x) * legs;
  return [
    ["hips", 1 - legs],
    ["upperleg.l", left * (1 - shin)],
    ["lowerleg.l", left * shin],
    ["upperleg.r", (legs - left) * (1 - shin)],
    ["lowerleg.r", (legs - left) * shin],
  ];
}

/** Сумки висят на ремне, но низ их немного отводит нога. */
function bagBones([, y]: Vector, side: Side): BoneShare[] {
  const leg = step(0.86, 0.72, y) * 0.35;
  return [
    [`upperleg${side}`, leg],
    ["hips", 1 - leg],
  ];
}

/** Тело и одежда, кроме обуви и подола. */
function bodyBones(piece: string, node: string, point: Vector, side: Side): BoneShare[] {
  if (/^(рубашка|жилет)$/.test(piece)) return shirtBones(node, point, side);
  if (/рукав|предплечье|перчатка|краг/.test(piece)) return forearmBones(point, side);
  if (piece === "штаны") return trouserBones(point);
  if (/сумки|кнопки|инструменты/.test(piece)) return bagBones(point, side);
  if (/ремень|ремня/.test(piece)) return [["hips", 1]];
  if (/тубус/.test(piece)) return [["chest", 1]];
  return torsoBones(point);
}

/**
 * Какие кости ведут точку. `side` это сторона парной вещи: широкий сапог может заходить за середину,
 * но ведёт его своя нога.
 */
export const weigh: WeighPiece = (piece, node, point, side) => {
  const [x, y] = point;
  const sideName = (side ?? (x >= 0 ? 1 : -1)) > 0 ? ".l" : ".r";
  if (/^(Gnome_(Head|Lashes|Lids|Mouth)|Goggles)/.test(node)) return headBones(piece, point);
  if (/^Boots/.test(node)) return bootBones(point, sideName);
  if (isOnSkirt(piece, node, y)) return skirtBones(piece, point);
  return bodyBones(piece, node, point, sideName);
};

/**
 * Лицо гнома с длинной шеей: голова у него поднята, а грудь остаётся на месте, иначе она выглянула бы
 * сквозь рубашку.
 */
function longNeckBones(point: Vector): BoneShare[] {
  const [[, share]] = headBones(faceName, point) as [BoneShare, BoneShare];
  const head = share * step(1.27, 1.325, point[1]);
  return [
    ["head", head],
    ["chest", 1 - head],
  ];
}

/**
 * То же для самого гнома: у него есть борода, а шея бывает длинной. Основу бороды ведут те же кости,
 * что и пряди на ней, иначе при повороте головы она выедет из-под них.
 */
export const weighGnome =
  ({ chin, neck }: GnomeKind): WeighPiece =>
  (piece, node, point, side) => {
    if (piece === beardRingName) return [["beard.m", 1]];
    if (node === "Gnome_Beard") return beardBones(...point, chin);
    if (neck && piece === faceName) return longNeckBones(point);
    return weigh(piece, node, point, side);
  };
