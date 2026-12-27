import type { FloorPlan } from "../plan/floor-plan.ts";
import { actorRoles } from "../roles.ts";
import {
  addSteps,
  type Character,
  keyOfTask,
  keyOfVisitSpot,
  keysOfCube,
  keysOfPlace,
  PostKind,
  StepKind,
} from "./character.ts";
import { startVisits, updateVisits } from "./check-show/visiting.ts";
import type { CrewHall } from "./crew-hall.ts";
import { call, findOwner } from "./errand-doers.ts";
import {
  balanceResting,
  type Change,
  goOut,
  orderOf,
  Phase,
  sendOut,
  startChange,
} from "./free-characters.ts";
import { spotBeside } from "./hall-spots.ts";
import type { CubeSpot, Staging } from "./staging.ts";
import { Doer, TaskEvent, type TaskMove } from "./task-moves.ts";

const goBeside = (place: CubeSpot, plan: FloorPlan) => ({
  kind: StepKind.go,
  spot: spotBeside(place, plan),
  keys: keysOfPlace(place),
});
/** Гном не берёт куб, пока у этого места идёт показ. */
const checkersBeside = (place: CubeSpot) => [
  keyOfVisitSpot("kitten", place),
  keyOfVisitSpot("judge", place),
];

// Requirement: scene/checkers / Сцена доигрывает показ
/** Гном берёт куб там, где он стоит, и относит на новое место или за дверь. */
function carry(change: Change, character: Character, { taskNumber, carrier, from, to }: TaskMove) {
  const { plan } = change.hall;
  if (from) {
    const isBeside = carrier === Doer.owner;
    addSteps(character, orderOf(change, Phase.clear), [
      ...(isBeside ? [] : [goBeside(from, plan)]),
      {
        kind: StepKind.take,
        taskNumber,
        keys: keysOfCube(taskNumber, from),
        awaited: checkersBeside(from),
      },
    ]);
  }
  const order = orderOf(change, Phase.bring);
  if (to) {
    const keys = keysOfCube(taskNumber, to);
    addSteps(character, order, [
      goBeside(to, plan),
      { kind: StepKind.put, taskNumber, place: to, keys },
    ]);
  } else {
    addSteps(character, order, [
      goOut(plan),
      { kind: StepKind.remove, taskNumber, keys: [keyOfTask(taskNumber)] },
    ]);
  }
}

/** Гном подходит к кубу, который принёс не он. Куб новой задачи появляется вместе с ним. */
function comeTo(
  change: Change,
  character: Character,
  place: CubeSpot,
  { taskNumber, event }: TaskMove,
) {
  const order = orderOf(change, Phase.come);
  addSteps(character, order, [goBeside(place, change.hall.plan)]);
  if (event !== TaskEvent.startedAnew) return;
  const keys = keysOfCube(taskNumber, place);
  addSteps(character, order, [{ kind: StepKind.appear, taskNumber, place, keys }]);
}

function release({ free }: Change, character: Character) {
  character.post = undefined;
  free.push(character);
}

/** Зовёт гнома нести куб. Гном из-за двери потом уходит, если при кубе остаётся не он. */
function sendCarrier(change: Change, move: TaskMove, place: CubeSpot): Character | undefined {
  if (!move.carrier) return undefined;
  const character = call(change, move.carrier, move, place);
  carry(change, character, move);
  if (move.carrier === Doer.newcomer && move.keeper !== Doer.newcomer) sendOut(change, character);
  return character;
}

/** Находит гнома, который останется при кубе. */
function sendKeeper(change: Change, move: TaskMove, carrier: Character | undefined) {
  const { keeper, to } = move;
  if (!keeper || !to) return undefined;
  if (carrier && keeper === move.carrier) return carrier;
  const character = call(change, keeper, move, to);
  comeTo(change, character, to, move);
  return character;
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

/** Раздаёт дела, которые следуют из одной перемены в цехе. `previous` говорит, что было до неё. */
export function giveErrands(hall: CrewHall, moves: readonly TaskMove[], previous: Staging) {
  const change = startChange(hall);
  updateVisits(change);
  for (const move of moves) handle(change, move);
  startVisits(change, previous);
  for (const role of actorRoles) balanceResting(change, role);
}
