import { Vector3 } from "three";
import { type BodyPart, pushOut } from "./body-parts.ts";
import { type Link, type Strand, shareIn } from "./strand.ts";

/** На какой высоте над полом волосы ложатся на пол. */
const floorHeight = 0.05;
/** Насколько волосы отстают от рывков тела вбок и вверх. */
const lag = { aside: 0.5, up: 0.12, strongest: 2 };
/** Быстрее этого прядь относительно тела не летит. */
const fastest = 3.5;
/** Столько раз за шаг прядь проверяют о тело и о собственную длину. */
const fittings = 2;
/** Как быстро прядь, которая касается тела, начинает ехать вместе с ним. */
const friction = 12;
/** Насколько важно, что прядь тянет к своему месту, когда она выходит из тела. */
const fallingHint = 0.5;

// Пряди считаются каждый кадр, поэтому векторы для расчёта созданы один раз.
const way = new Vector3();
const goalNow = new Vector3();
const pace = new Vector3();
const before = new Vector3();
const offset = new Vector3();

/** Передаёт пряди рывок тела: её место стало двигаться с другой скоростью. */
export function jerkStrand({ links }: Strand, size: number, seconds: number) {
  for (const link of links) {
    pace.copy(link.to).sub(link.from).divideScalar(seconds);
    offset.copy(pace).sub(link.pace);
    offset.set(offset.x * lag.aside, offset.y * lag.up, offset.z * lag.aside);
    link.speed.sub(offset.clampLength(0, lag.strongest * size));
    link.pace.copy(pace);
  }
}

/** Положение частей тела посреди кадра. */
type PartBetween = { part: BodyPart; from: Vector3; to: Vector3 };

/** Часть тела, которой коснулось звено, и место касания от 0 до 1. */
type Touch = { part: BodyPart; place: number };

/** Часть расчёта: какая доля кадра прошла, сколько длится шаг и весь кадр. */
type Step = { share: number; seconds: number; frameSeconds: number };

/**
 * Выводит звено из тела в сторону места, к которому его тянет, и возвращает ему длину. Отдаёт часть
 * тела, которой оно коснулось.
 */
function fitLink(
  link: Link,
  above: Link,
  goal: Vector3,
  { thickness, body }: Movement,
): Touch | undefined {
  let touched: Touch | undefined;
  const { between, size, floor } = body;
  way.copy(goal).sub(link.at).normalize();
  for (let round = 0; round < fittings; round += 1) {
    for (const { part, from, to } of between) {
      const reach = (part.radius + thickness) * size;
      const at = pushOut(link.at, { from, to }, { reach, way, share: fallingHint });
      if (at !== undefined) touched = { part, place: at };
    }
    link.at.y = Math.max(link.at.y, floor + floorHeight * size);
    offset.copy(link.at).sub(above.at);
    link.at.copy(above.at).addScaledVector(offset, (link.length * size) / (offset.length() || 1));
  }
  return touched;
}

/** Тело посреди кадра. Рук здесь нет, потому что место пряди уже выбрано в обход них. */
export type Body = { between: readonly PartBetween[]; size: number; floor: number };

/** Там, где прядь касается тела, она не скользит, а едет вместе с ним. */
function rubAgainst(link: Link, { part, place }: Touch, { seconds, frameSeconds }: Step) {
  const { from, to, before: was } = part;
  pace.copy(from).sub(was.from);
  pace.lerp(offset.copy(to).sub(was.to), place);
  pace.divideScalar(frameSeconds).sub(link.pace);
  link.speed.lerp(pace, shareIn(friction, seconds));
}

/** Тянет звено к его месту, а рядом с телом ведёт вдоль тела. */
function moveLink(link: Link, above: Link, goal: Vector3, movement: Movement) {
  const { body, step } = movement;
  const { seconds } = step;
  offset.copy(goal).sub(link.at).multiplyScalar(link.firmness).add(link.load);
  link.speed.addScaledVector(offset, seconds).divideScalar(1 + seconds * link.drag);
  before.copy(link.at);
  link.at.addScaledVector(link.speed, seconds).addScaledVector(link.pace, seconds);
  const touch = fitLink(link, above, goal, movement);
  link.speed.copy(link.at).sub(before).divideScalar(seconds).sub(link.pace);
  link.speed.clampLength(0, fastest * body.size);
  if (touch) rubAgainst(link, touch, step);
}

/** С чем считается один шаг пряди. */
type Movement = { thickness: number; body: Body; step: Step };

/** Двигает прядь на один короткий шаг. */
export function moveStrand({ links, manner }: Strand, body: Body, step: Step) {
  const movement = { thickness: manner.thickness, body, step };
  for (const [index, link] of links.entries()) {
    const goal = goalNow.copy(link.from).lerp(link.to, step.share);
    const above = links[index - 1];
    if (above) moveLink(link, above, goal, movement);
    else link.at.copy(goal);
  }
}
