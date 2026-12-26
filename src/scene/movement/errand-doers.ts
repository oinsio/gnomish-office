import type { Point } from "../plan/floor-plan.ts";
import { type CrewHall, seatAt } from "./crew-hall.ts";
import { lengthOf } from "./floor/floor-path.ts";
import {
  addSteps,
  createNewcomer,
  type Gnome,
  isAtCube,
  keyOfSeat,
  PostKind,
  StepKind,
} from "./gnome.ts";
import { spotBeside } from "./hall-spots.ts";
import type { CubeSpot } from "./staging.ts";
import { Doer, type TaskMove } from "./task-moves.ts";

/**
 * Порядок шагов одной перемены. Сначала все освобождают места, потом ставят кубы, потом к кубам
 * подходят их гномы. Поэтому два гнома никогда не ждут друг друга.
 */
export const Phase = { clear: 0, bring: 1, come: 2, settle: 3 } as const;
const phases = Object.keys(Phase).length;

/** Одна перемена в цехе: новая расстановка и дела, которые из неё следуют. */
export type Change = {
  hall: CrewHall;
  /** Какая это перемена по счёту. */
  count: number;
  /** Гномы, у которых больше нет дела. */
  free: Gnome[];
};

export const orderOf = ({ count }: Change, phase: number) => count * phases + phase;

/** Гном, который войдёт в дверь, с кубом или без. */
export function callNewcomer(change: Change, cube?: string): Gnome {
  const { gnomes, createId, plan } = change.hall;
  const gnome = createNewcomer(createId(), plan);
  gnomes.push(gnome);
  const phase = cube === undefined ? Phase.clear : Phase.bring;
  addSteps(gnome, orderOf(change, phase), [{ kind: StepKind.enter, cube }]);
  return gnome;
}

type Sitting = { gnome: Gnome; seat: number };

/** Кто отдыхает или идёт отдыхать и на каком месте. */
export const findResting = ({ gnomes }: CrewHall): Sitting[] =>
  gnomes.flatMap((gnome) =>
    gnome.post?.kind === PostKind.rest ? [{ gnome, seat: gnome.post.seat }] : [],
  );

/** Поднимает гнома с места отдыха. */
export function standUp(change: Change, { gnome, seat }: Sitting) {
  addSteps(gnome, orderOf(change, Phase.clear), [
    { kind: StepKind.rise, seat, keys: [keyOfSeat(seat)] },
  ]);
  gnome.post = undefined;
}

/** Отдыхающий гном, которому до этого места идти меньше всех. Если отдыхающих нет, входит новый. */
function callResting(change: Change, target: Point): Gnome {
  const { hall } = change;
  function wayFrom({ gnome, seat }: Sitting): number {
    const isSeated = gnome.steps.length === 0;
    const start = isSeated ? seatAt(hall.plan, seat).approach : gnome.position;
    return lengthOf(start, hall.floor.findPath(start, target) ?? [target]);
  }
  const [nearest] = findResting(hall)
    .map((sitting) => ({ sitting, way: wayFrom(sitting) }))
    .sort((first, second) => first.way - second.way);
  if (!nearest) return callNewcomer(change);
  standUp(change, nearest.sitting);
  return nearest.sitting.gnome;
}

export const findOwner = ({ gnomes }: CrewHall, taskNumber: string) =>
  gnomes.find((gnome) => isAtCube(gnome, taskNumber));

/** Зовёт того, кто должен заняться кубом. Место говорит, куда ему идти сначала. */
export function call(change: Change, doer: Doer, move: TaskMove, place: CubeSpot): Gnome {
  const { taskNumber, from } = move;
  switch (doer) {
    case Doer.owner: {
      const owner = findOwner(change.hall, taskNumber);
      if (!owner) throw new Error(`У куба ${taskNumber} нет гнома`);
      return owner;
    }
    case Doer.resting:
      return callResting(change, spotBeside(place, change.hall.plan));
    case Doer.newcomer:
      return callNewcomer(change, from ? undefined : taskNumber);
  }
}
