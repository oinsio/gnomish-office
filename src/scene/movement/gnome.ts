import type { FloorPlan, Point, Spot } from "../plan/floor-plan.ts";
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
  /** Уйти из цеха. Гном уже стоит за дверью. */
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
  | { kind: typeof StepKind.leave };

/**
 * Шаг из очереди гнома. Ключи называют места и кубы, о которых идёт речь. Из двух шагов с общим
 * ключом раньше делается тот, у которого меньше номер.
 */
export type Step = Deed & { order: number; keys: string[] };

export const PostKind = { cube: "cube", rest: "rest" } as const;

/** Чем гном занят, когда все его шаги сделаны. */
type Post =
  | { kind: typeof PostKind.cube; taskNumber: string; place: CubeSpot }
  | { kind: typeof PostKind.rest; seat: number };

export type Gnome = Walker & {
  /** Гном, который ещё не вошёл в дверь, никому не мешает и не виден. */
  isInside: boolean;
  /** Гном, который уходит, поста не имеет. */
  post: Post | undefined;
  steps: Step[];
};

export const keyOfTask = (taskNumber: string) => `task ${taskNumber}`;
export const keyOfSeat = (seat: number) => `seat ${seat}`;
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

type Draft = Deed & { keys?: string[] };

/** Дописывает гному шаги с этим номером. */
export function addSteps(gnome: Gnome, order: number, drafts: readonly Draft[]) {
  gnome.steps.push(...drafts.map((draft) => ({ keys: [], ...draft, order })));
}

const pointOf = ({ x, z }: Point): Point => ({ x, z });

/** Гном без дела, который ждёт за дверью. */
export const createNewcomer = (id: number, { door }: FloorPlan): Gnome => ({
  id,
  position: pointOf(door.entry),
  turn: door.entry.turn,
  cube: undefined,
  walk: undefined,
  isInside: false,
  post: undefined,
  steps: [],
});

/** Ставит гнома на место без ходьбы. */
export function standAt(gnome: Gnome, spot: Spot) {
  gnome.position = pointOf(spot);
  gnome.turn = spot.turn;
}

export const isAtCube = (gnome: Gnome, taskNumber: string) =>
  gnome.post?.kind === PostKind.cube && gnome.post.taskNumber === taskNumber;
