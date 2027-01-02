import { Role } from "../../workshop/staff.ts";
import type { FloorPlan, Point, Spot } from "../plan/floor-plan.ts";
import type { ActorRole, Appearance } from "../roles.ts";
import type { Visit } from "./check-show/visit.ts";
import { type CubeSpot, isAtStation, PlaceKind } from "./staging.ts";
import type { Walker } from "./walking.ts";

export const StepKind = {
  /** Войти в дверь, с кубом или без. */
  enter: "enter",
  /** Встать с места отдыха. */
  rise: "rise",
  /** Пройти к месту. Один такой шаг считается переходом. */
  go: "go",
  /** Взять куб. */
  take: "take",
  /** Поставить куб, который гном несёт. */
  put: "put",
  /** Куб новой задачи появляется, потому что гном к нему пришёл. */
  appear: "appear",
  /** Унесённый куб пропадает за дверью. */
  remove: "remove",
  /** Сесть отдыхать. */
  sit: "sit",
  /** Запрыгнуть на верстак или спрыгнуть с него. */
  jump: "jump",
  /** Показать у куба всё, ради чего персонаж пришёл. */
  show: "show",
  /** Уйти из цеха. Персонаж уже стоит за дверью. */
  leave: "leave",
} as const;

type Deed =
  | { kind: typeof StepKind.enter; cube: string | undefined }
  | { kind: typeof StepKind.rise | typeof StepKind.sit; seat: number }
  | { kind: typeof StepKind.go; spot: Spot }
  | { kind: typeof StepKind.take | typeof StepKind.remove; taskNumber: string }
  | {
      kind: typeof StepKind.put | typeof StepKind.appear;
      taskNumber: string;
      place: CubeSpot;
    }
  | { kind: typeof StepKind.jump; spot: Spot; isUp: boolean }
  | { kind: typeof StepKind.show | typeof StepKind.leave };

/**
 * Шаг из очереди персонажа. Ключи называют места и кубы, о которых идёт речь. Из двух шагов с общим
 * ключом раньше делается тот, у которого меньше номер.
 */
export type Step = Deed & {
  order: number;
  keys: string[];
  /** Чужие ключи, которых шаг ждёт. Если их нет, он ждёт только своих. */
  awaited: string[];
};

export const PostKind = { cube: "cube", rest: "rest" } as const;

/** Чем персонаж занят, когда все его шаги сделаны. */
type Post =
  | { kind: typeof PostKind.cube; taskNumber: string; place: CubeSpot }
  | { kind: typeof PostKind.rest; seat: number };

export type Character = Walker & {
  role: ActorRole;
  /** Код окраса. Он есть только у котёнка. */
  coat: string | undefined;
  /** Облик. Он есть только у гнома, и только если в наборе есть из чего выбирать. */
  appearance: Appearance | undefined;
  /** Персонаж, который ещё не вошёл в дверь, никому не мешает и не виден. */
  isInside: boolean;
  /** Персонаж, который уходит, поста не имеет. */
  post: Post | undefined;
  /** К какому кубу он пришёл проверять или выбирать. */
  visit: Visit | undefined;
  steps: Step[];
  /** Котёнок стоит на верстаке. */
  isOnBench: boolean;
  /** Сколько секунд идёт прыжок. */
  jumpSeconds: number | undefined;
};

export const keyOfTask = (taskNumber: string) => `task ${taskNumber}`;
export const keyOfSeat = (role: ActorRole, seat: number) => `${role} seat ${seat}`;
/** У места в стопке ключа нет, потому что стопка сама сдвигается, когда из неё берут куб. */
export function keysOfPlace(place: CubeSpot): string[] {
  if (place.kind === PlaceKind.pile) return [];
  const station = isAtStation(place) ? place.stationIndex : "";
  return [`${place.kind} ${station} ${place.index}`];
}

/** Ключи куба и места, на котором он стоит или будет стоять. */
export const keysOfCube = (taskNumber: string, place: CubeSpot) => [
  keyOfTask(taskNumber),
  ...keysOfPlace(place),
];

type Draft = Deed & { keys?: string[]; awaited?: string[] };

/** Ключ места, на котором стоит проверяющий. Судья и арбитр встают на одно место гостя. */
export const keyOfVisitSpot = (role: ActorRole, place: CubeSpot) =>
  `${role === Role.kitten ? "kitten" : "guest"} beside ${keysOfPlace(place)}`;

/** Дописывает персонажу шаги с этим номером. */
export function addSteps(character: Character, order: number, drafts: readonly Draft[]) {
  character.steps.push(...drafts.map((draft) => ({ keys: [], awaited: [], ...draft, order })));
}

const pointOf = ({ x, z }: Point): Point => ({ x, z });

/** Персонаж без дела, который ждёт за дверью. */
export const createNewcomer = (id: number, role: ActorRole, { door }: FloorPlan): Character => ({
  id,
  role,
  coat: undefined,
  appearance: undefined,
  position: pointOf(door.entry),
  turn: door.entry.turn,
  cube: undefined,
  walk: undefined,
  isInside: false,
  post: undefined,
  visit: undefined,
  isOnBench: false,
  jumpSeconds: undefined,
  steps: [],
});

/** Ставит персонажа на место без ходьбы. */
export function standAt(character: Character, spot: Spot) {
  character.position = pointOf(spot);
  character.turn = spot.turn;
}

export const isAtCube = (character: Character, taskNumber: string) =>
  character.post?.kind === PostKind.cube && character.post.taskNumber === taskNumber;
