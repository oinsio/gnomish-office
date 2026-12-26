import type { Point } from "../plan/floor-plan.ts";
import { distanceBetween, type Floor, lengthOf, pointBetween } from "./floor/floor-path.ts";

/** Метров в секунду. */
const speed = 3.3;
/** Ближе этого два гнома не сходятся. */
export const leastGap = 0.6;
/** На таком расстоянии гном уступает тому, кто идёт навстречу и важнее его. */
const yieldAt = 1;
/** Дольше этого гном не ждёт и ищет путь в обход стоящих рядом. */
const patienceSeconds = 1;
/** Через столько секунд без движения вперёд гном идёт сквозь помеху. */
const stuckSeconds = 3;
/** После неудачного поиска следующий будет не раньше чем через столько секунд. */
const searchPauseSeconds = 0.5;
/** Дальше этого гномы новому пути не мешают: пока до них дойдёшь, они уйдут. */
const nearby = 6;
/** Запас, чтобы новый путь не шёл впритык к другому гному. */
const detourMargin = 0.02;
/** Насколько короче должен стать путь, чтобы считать, что гном продвинулся. */
const leastProgress = 0.05;
/** Уступая, гном отходит вдвое медленнее, чем идёт. */
const stepAsideSpeed = speed / 2;

type Walk = {
  floor: Floor;
  goal: Point;
  path: Point[];
  /** Когда гном начал путь, в секундах. Кто начал раньше, тот идёт первым. */
  startedAt: number;
  /** Идёт ли он в этот миг или стоит и ждёт. */
  isMoving: boolean;
  /** Гном застрял и идёт сквозь помеху. */
  isThrough: boolean;
  /** Самый короткий остаток пути, до которого гном дошёл. */
  leastLeft: number;
  stuckFor: number;
  waitedFor: number;
  searchPause: number;
};

/** Гном в зале. Пока он стоит на своём месте, пути у него нет. */
export type Walker = {
  /** По порядку появления в зале. */
  id: number;
  position: Point;
  /** Поворот вокруг вертикали в радианах. */
  turn: number;
  /** Номер задачи, куб которой он несёт. */
  cube: string | undefined;
  walk: Walk | undefined;
};
type Walking = Walker & { walk: Walk };

const isWalking = (walker: Walker): walker is Walking => walker.walk !== undefined;

/** Отправляет гнома в путь. Если пути нет, гном идёт напрямик, чтобы не остаться навсегда. */
export function startWalk(walker: Walker, goal: Point, floor: Floor, startedAt: number) {
  const way = floor.findPath(walker.position, goal);
  const path = way ?? [{ x: goal.x, z: goal.z }];
  walker.walk = {
    floor,
    goal,
    path,
    startedAt,
    isMoving: false,
    isThrough: way === undefined,
    leastLeft: lengthOf(walker.position, path),
    stuckFor: 0,
    waitedFor: 0,
    searchPause: 0,
  };
}

// Requirement: scene/walking / Кто идёт первым
/** Порядок, в котором гномы проходят: сначала с кубом, потом кто раньше вышел, потом кто раньше появился. */
const byImportance = (first: Walking, second: Walking) =>
  Number(second.cube !== undefined) - Number(first.cube !== undefined) ||
  first.walk.startedAt - second.walk.startedAt ||
  first.id - second.id;

const isMoreImportant = (first: Walking, second: Walking) => byImportance(first, second) < 0;

/** Где гном окажется, если пройдёт по пути столько метров, и какой путь ему останется. */
function lookAhead({ position, walk }: Walking, distance: number): { at: Point; path: Point[] } {
  let at = position;
  let left = distance;
  for (const [index, corner] of walk.path.entries()) {
    const length = distanceBetween(at, corner);
    if (length > left) {
      return { at: pointBetween(at, corner, left / length), path: walk.path.slice(index) };
    }
    left -= length;
    at = corner;
  }
  return { at, path: [] };
}

/** Направление на следующий поворот пути. Длина равна единице, а у стоящего на месте нулю. */
function headingOf({ position, walk }: Walking): Point {
  const next = walk.path.find((corner) => distanceBetween(position, corner) > 0) ?? position;
  const length = distanceBetween(position, next) || 1;
  return { x: (next.x - position.x) / length, z: (next.z - position.z) / length };
}

/** Сближаются ли два гнома, если оба идут своими путями. */
function areApproaching(first: Walking, second: Walking): boolean {
  const mine = headingOf(first);
  const other = headingOf(second);
  const across = second.position.x - first.position.x;
  const along = second.position.z - first.position.z;
  return across * (mine.x - other.x) + along * (mine.z - other.z) > 0;
}

/** Станет ли гном в этой точке слишком близко к другому. Отойти от него можно всегда. */
function isTooClose(from: Point, to: Point, other: Walker): boolean {
  const gap = distanceBetween(to, other.position);
  return gap < leastGap && gap < distanceBetween(from, other.position);
}

/** Гномы, к которым он подошёл бы слишком близко, если бы прошёл столько метров. */
function findBlocking(walker: Walking, others: readonly Walker[], distance: number): Walker[] {
  const { at } = lookAhead(walker, distance);
  return others.filter((other) => isTooClose(walker.position, at, other));
}

/** Проходит этот отрезок пути и поворачивается лицом по ходу. */
function advance(walker: Walking, distance: number) {
  const heading = headingOf(walker);
  if (heading.x !== 0 || heading.z !== 0) walker.turn = Math.atan2(heading.x, heading.z);
  const { at, path } = lookAhead(walker, distance);
  walker.position = at;
  walker.walk.path = path;
}

/** Отходит на шаг в сторону с пути более важного гнома, если там свободно. */
function stepAside(
  walker: Walking,
  important: Walking,
  others: readonly Walker[],
  seconds: number,
) {
  const { position, walk } = walker;
  const ahead = headingOf(important);
  const across = position.x - important.position.x;
  const along = position.z - important.position.z;
  // Гном уходит в ту сторону, в которую уже сдвинут от чужого пути.
  const side = Math.sign(along * ahead.x - across * ahead.z) || 1;
  const step = stepAsideSpeed * seconds * side;
  const target = { x: position.x - ahead.z * step, z: position.z + ahead.x * step };
  if (others.some((other) => isTooClose(position, target, other))) return;
  if (!walk.floor.isRoomyAt(target)) return;
  walker.position = target;
  walk.path = walk.floor.findPath(target, walk.goal) ?? walk.path;
}

/** Гном стоит этот кадр. Если мешает тот, кто важнее его, гном заодно уходит с чужого пути. */
function wait(walker: Walking, obstacle: Walker, others: readonly Walker[], seconds: number) {
  walker.walk.isMoving = false;
  walker.walk.waitedFor += seconds;
  if (isWalking(obstacle) && isMoreImportant(obstacle, walker)) {
    stepAside(walker, obstacle, others, seconds);
  }
}

/** Меняет путь гнома на путь в обход этих гномов. Говорит, нашёлся ли он. */
function takeDetour(walker: Walking, around: readonly Walker[]): boolean {
  const { position, walk } = walker;
  if (walk.searchPause > 0) return false;
  const circles = around
    .filter((other) => distanceBetween(position, other.position) < nearby)
    .map((other) => ({ ...other.position, radius: leastGap + detourMargin }));
  const path = walk.floor.findPath(position, walk.goal, circles);
  if (!path) {
    walk.searchPause = searchPauseSeconds;
    return false;
  }
  walk.path = path;
  // Путь в обход длиннее прежнего, поэтому продвижение по нему считается заново.
  walk.leastLeft = lengthOf(position, path);
  return true;
}

/** Важный гном, который идёт навстречу и уже близко. */
const findOncoming = (walker: Walking, others: readonly Walker[]) =>
  others
    .filter(isWalking)
    .find(
      (other) =>
        other.walk.isMoving &&
        isMoreImportant(other, walker) &&
        distanceBetween(walker.position, other.position) < yieldAt &&
        areApproaching(walker, other),
    );

/** Решает, идёт ли гном в этот кадр, и если он ждёт слишком долго, ищет ему другой путь. */
function takeTurn(walker: Walking, others: readonly Walker[], seconds: number) {
  const { walk } = walker;
  const step = speed * seconds;
  const blocking = findBlocking(walker, others, step);
  const oncoming = findOncoming(walker, others);
  const goesFirst = (other: Walker) =>
    isWalking(other) && (other.walk.isMoving || isMoreImportant(other, walker));
  const awaited = oncoming ?? blocking.find(goesFirst);
  const obstacle = awaited ?? blocking[0];
  const isTired = walk.waitedFor > patienceSeconds;
  const canGoRound = (around: readonly Walker[]) =>
    takeDetour(walker, around) && findBlocking(walker, around, step).length === 0;
  // Того, кто скоро уйдёт, гном сначала ждёт, а стоящего обходит сразу.
  const mayGo = !obstacle || (isTired ? canGoRound(others) : !awaited && canGoRound(blocking));
  if (mayGo) {
    walk.isMoving = true;
    walk.waitedFor = 0;
    advance(walker, step);
  } else if (obstacle) {
    wait(walker, obstacle, others, seconds);
  }
}

/** Следит, продвигается ли гном. Застрявший дальше идёт сквозь помеху. */
function watchProgress({ position, walk }: Walking, seconds: number) {
  const left = lengthOf(position, walk.path);
  if (left < walk.leastLeft - leastProgress) {
    walk.leastLeft = left;
    walk.stuckFor = 0;
  } else {
    walk.stuckFor += seconds;
  }
  if (walk.stuckFor > stuckSeconds) walk.isThrough = true;
}

/** Гном, который прошёл весь путь, больше никуда не идёт. */
function stopAtGoal(walker: Walker) {
  if (walker.walk?.path.length === 0) walker.walk = undefined;
}

// Requirement: scene/walking / Гномы не сталкиваются
/** Проводит всех идущих гномов по их путям за это время. */
export function moveWalkers(walkers: readonly Walker[], seconds: number) {
  for (const walking of walkers.filter(isWalking).sort(byImportance)) {
    const { walk } = walking;
    walk.searchPause -= seconds;
    if (walk.isThrough) {
      walk.isMoving = true;
      advance(walking, speed * seconds);
    } else {
      // Сквозь идущего напролом проходить можно, иначе он задержал бы и остальных.
      const others = walkers.filter((other) => other !== walking && !other.walk?.isThrough);
      takeTurn(walking, others, seconds);
      watchProgress(walking, seconds);
    }
    stopAtGoal(walking);
  }
}
