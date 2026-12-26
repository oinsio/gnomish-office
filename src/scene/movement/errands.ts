import type { FloorPlan } from "../plan/floor-plan.ts";
import { type CrewHall, seatAt } from "./crew-hall.ts";
import {
  type Change,
  call,
  callNewcomer,
  findOwner,
  findResting,
  orderOf,
  Phase,
  standUp,
} from "./errand-doers.ts";
import {
  addSteps,
  type Gnome,
  keyOfSeat,
  keyOfTask,
  keysOfPlace,
  PostKind,
  StepKind,
} from "./gnome.ts";
import { spotBeside } from "./hall-spots.ts";
import type { CubeSpot } from "./staging.ts";
import { Doer, TaskEvent, type TaskMove } from "./task-moves.ts";

const goBeside = (place: CubeSpot, plan: FloorPlan) => ({
  kind: StepKind.go,
  spot: spotBeside(place, plan),
  keys: keysOfPlace(place),
});
const goOut = ({ door }: FloorPlan) => ({ kind: StepKind.go, spot: door.exit });

const keysOf = (taskNumber: string, place: CubeSpot) => [
  keyOfTask(taskNumber),
  ...keysOfPlace(place),
];

/** Гном берёт куб там, где он стоит, и относит на новое место или за дверь. */
function carry(change: Change, gnome: Gnome, { taskNumber, carrier, from, to }: TaskMove) {
  const { plan } = change.hall;
  if (from) {
    const isBeside = carrier === Doer.owner;
    addSteps(gnome, orderOf(change, Phase.clear), [
      ...(isBeside ? [] : [goBeside(from, plan)]),
      { kind: StepKind.take, taskNumber, keys: keysOf(taskNumber, from) },
    ]);
  }
  const order = orderOf(change, Phase.bring);
  if (to) {
    const keys = keysOf(taskNumber, to);
    addSteps(gnome, order, [
      goBeside(to, plan),
      { kind: StepKind.put, taskNumber, place: to, keys },
    ]);
  } else {
    addSteps(gnome, order, [
      goOut(plan),
      { kind: StepKind.remove, taskNumber, keys: [keyOfTask(taskNumber)] },
    ]);
  }
}

/** Гном подходит к кубу, который принёс не он. Куб новой задачи появляется вместе с ним. */
function comeTo(change: Change, gnome: Gnome, place: CubeSpot, { taskNumber, event }: TaskMove) {
  const order = orderOf(change, Phase.come);
  addSteps(gnome, order, [goBeside(place, change.hall.plan)]);
  if (event !== TaskEvent.startedAnew) return;
  const keys = keysOf(taskNumber, place);
  addSteps(gnome, order, [{ kind: StepKind.appear, taskNumber, place, keys }]);
}

function sendOut(change: Change, gnome: Gnome) {
  // Гном, который вынес куб, уже стоит за дверью.
  const isOut = gnome.steps.at(-1)?.kind === StepKind.remove;
  addSteps(gnome, orderOf(change, Phase.settle), [
    ...(isOut ? [] : [goOut(change.hall.plan)]),
    { kind: StepKind.leave },
  ]);
}

function release({ free }: Change, gnome: Gnome) {
  gnome.post = undefined;
  free.push(gnome);
}

/** Зовёт гнома нести куб. Гном из-за двери потом уходит, если при кубе остаётся не он. */
function sendCarrier(change: Change, move: TaskMove, place: CubeSpot): Gnome | undefined {
  if (!move.carrier) return undefined;
  const gnome = call(change, move.carrier, move, place);
  carry(change, gnome, move);
  if (move.carrier === Doer.newcomer && move.keeper !== Doer.newcomer) sendOut(change, gnome);
  return gnome;
}

/** Находит гнома, который останется при кубе. */
function sendKeeper(change: Change, move: TaskMove, carrier: Gnome | undefined) {
  const { keeper, to } = move;
  if (!keeper || !to) return undefined;
  if (carrier && keeper === move.carrier) return carrier;
  const gnome = call(change, keeper, move, to);
  comeTo(change, gnome, to, move);
  return gnome;
}

/** Гном ещё идёт к новой задаче, а она уже ушла. Тогда её куб так и не появится. */
function forgetNewTask({ hall }: Change, { taskNumber, event }: TaskMove): boolean {
  const steps = findOwner(hall, taskNumber)?.steps;
  const isForgotten = event === TaskEvent.finished && steps?.at(-1)?.kind === StepKind.appear;
  if (isForgotten) steps?.pop();
  return isForgotten;
}

function handle(change: Change, move: TaskMove) {
  const { from, to, taskNumber } = move;
  const place = from ?? to;
  if (!place) return;
  const owner = findOwner(change.hall, taskNumber);
  const carrier = forgetNewTask(change, move) ? undefined : sendCarrier(change, move, place);
  const keeper = sendKeeper(change, move, carrier);
  if (owner && owner !== keeper) release(change, owner);
  if (keeper && to) keeper.post = { kind: PostKind.cube, taskNumber, place: to };
}

function sendToSeat(change: Change, gnome: Gnome, seat: number) {
  const keys = [keyOfSeat(seat)];
  addSteps(gnome, orderOf(change, Phase.settle), [
    { kind: StepKind.go, spot: seatAt(change.hall.plan, seat).approach, keys },
    { kind: StepKind.sit, seat, keys },
  ]);
  gnome.post = { kind: PostKind.rest, seat };
}

// Requirement: scene/task-moves / Число гномов в зале
/** Сажает свободных, пока отдыхающих меньше, чем положено. Остальные и лишние уходят. */
function balanceResting(change: Change) {
  const { hall, free } = change;
  const { resting: count } = hall.staging;
  const resting = findResting(hall);
  for (const extra of resting.slice(count)) {
    standUp(change, extra);
    sendOut(change, extra.gnome);
  }
  const taken = resting.slice(0, count).map(({ seat }) => seat);
  const freeSeats = hall.plan.restSeats
    .map((_, seat) => seat)
    .filter((seat) => !taken.includes(seat))
    .slice(0, count - taken.length);
  for (const seat of freeSeats) sendToSeat(change, free.shift() ?? callNewcomer(change), seat);
  for (const gnome of free) sendOut(change, gnome);
}

/** Раздаёт гномам дела, которые следуют из одной перемены в цехе. `count` считает перемены. */
export function giveErrands(hall: CrewHall, count: number, moves: readonly TaskMove[]) {
  const change: Change = { hall, count, free: [] };
  for (const move of moves) handle(change, move);
  balanceResting(change);
}
