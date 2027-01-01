import { Quaternion, Vector3 } from "three";
import { type BodyPart, type BodyPose, pushOut } from "./body-parts.ts";
import type { Link, Strand } from "./strand.ts";

/** Столько раз звено выводят из тела и возвращают ему длину. Обычно хватает двух. */
const rounds = 12;
/** Насколько прядь не достаёт до кожи, в мерках модели. */
const gap = 0.004;
/** Насколько важна подсказка, в какую сторону выходить, по сравнению с самым коротким путём. */
const hint = 0.6;
/** Сколько сторон и наклонов перебирается, когда прядь зажата между рукой и грудью. */
const search = { sides: 24, leans: 36 };

// Пряди считаются каждый кадр, поэтому векторы для расчёта созданы один раз.
const wayOut = new Vector3();
const offset = new Vector3();
const nowhere = new Vector3();

/** Тело, от которого уводят прядь, и сторона, в которую ей лучше выходить. */
type Clearing = { pose: BodyPose; way: Vector3; seconds: number | undefined };

const isInside = (link: Link, { from, to, radius }: BodyPart, size: number) =>
  pushOut(
    offset.copy(link.shown),
    { from, to },
    { reach: radius * size, way: nowhere, share: 0 },
  ) !== undefined;

const isOutside = (link: Link, { parts, size }: Pick<BodyPose, "parts" | "size">) =>
  !parts.some((part) => isInside(link, part, size));

/** Возвращает звену его длину. */
function keepLength(link: Link, above: Link, size: number) {
  offset.copy(link.shown).sub(above.shown).normalize();
  link.shown.copy(above.shown).addScaledVector(offset, link.length * size);
}

/** Выводит звено из частей тела, в которых оно оказалось. Отдаёт `true`, если оно снаружи. */
function leaveBody(link: Link, above: Link, { pose, way }: Clearing): boolean {
  const { parts, size } = pose;
  for (const part of parts) {
    pushOut(link.shown, part, { reach: (part.radius + gap) * size, way, share: hint });
  }
  keepLength(link, above, size);
  return isOutside(link, pose);
}

const wantedNow = new Vector3();
const axis = new Vector3();
const lean = new Quaternion();
const around = new Quaternion();

/** Ищет свободное место, отклоняя звено от направления `wanted` всё сильнее. Длина у него прежняя. */
function searchAround(link: Link, above: Link, wanted: Vector3, { pose, way }: Clearing) {
  axis.copy(wanted).cross(way).normalize();
  for (let step = 0; step <= search.leans; step += 1) {
    lean.setFromAxisAngle(axis, (Math.PI * step) / search.leans);
    for (let side = 0; side < search.sides; side += 1) {
      around.setFromAxisAngle(offset.copy(wanted).normalize(), (2 * Math.PI * side) / search.sides);
      link.shown.copy(wanted).applyQuaternion(lean).applyQuaternion(around).add(above.shown);
      if (isOutside(link, pose)) return;
    }
  }
}

/**
 * Прядь зажата: из руки короткий путь ведёт в грудь, а из груди в руку. Место ищется рядом с тем, где
 * звено было видно в прошлом кадре, чтобы оно не прыгало. Без времени прежнего места нет, и поиск
 * начинается от нынешнего.
 */
function findFreePlace(link: Link, above: Link, clearing: Clearing) {
  const { pose, seconds } = clearing;
  const wanted =
    seconds === undefined
      ? wantedNow.copy(link.shown).sub(above.shown)
      : wantedNow.copy(link.hung).setLength(link.length * pose.size);
  searchAround(link, above, wanted, clearing);
}

/** Быстрее этого показанное звено не перескакивает с одной стороны руки на другую. */
const fastest = 3.5;

/** Вывели ли звено так далеко от прежнего места, что глаз увидит скачок. */
const hasJumped = (link: Link, above: Link, size: number, seconds: number | undefined) =>
  seconds !== undefined &&
  offset.copy(link.shown).sub(above.shown).distanceTo(link.hung) > fastest * size * seconds;

/** Ведёт звено к его месту от того, где оно было видно в прошлом кадре, а не сразу. */
function approach(link: Link, above: Link, size: number, seconds: number | undefined) {
  if (seconds === undefined) return;
  offset.copy(link.shown).sub(above.shown).sub(link.hung);
  offset.clampLength(0, fastest * size * seconds);
  link.shown.copy(above.shown).add(link.hung).add(offset);
}

/** Выводит звено наружу. */
function clearLink(link: Link, above: Link, clearing: Clearing) {
  const { pose, seconds } = clearing;
  approach(link, above, pose.size, seconds);
  keepLength(link, above, pose.size);
  let isFree = isOutside(link, pose);
  for (let round = 0; round < rounds && !isFree; round += 1) {
    isFree = leaveBody(link, above, clearing);
  }
  if (!isFree || hasJumped(link, above, pose.size, seconds)) {
    findFreePlace(link, above, clearing);
  }
  link.hung.copy(link.shown).sub(above.shown);
}

/**
 * Последний шаг перед показом. Прядь обходит руку плавно и поэтому опаздывает за быстрым взмахом, и рука
 * успевает войти в неё. Здесь показанная прядь выходит наружу сразу, а длина у неё прежняя. Без времени
 * прежнее место пряди не считается.
 */
export function clearStrand(
  { links, manner }: Strand,
  pose: BodyPose,
  seconds: number | undefined,
) {
  const way = wayOut.copy(pose.ahead).multiplyScalar(manner.onBack ? -1 : 1);
  for (const [index, link] of links.entries()) {
    const above = links[index - 1];
    if (above) clearLink(link, above, { pose, way, seconds });
  }
}
