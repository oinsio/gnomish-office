import { arrangeLooseCubes, type CrewHall, liftCube, putCube, seatAt } from "./crew-hall.ts";
import { distanceBetween } from "./floor/floor-path.ts";
import { type Gnome, type Step, StepKind, standAt } from "./gnome.ts";
import { leastGap, moveWalkers, startWalk } from "./walking.ts";

/** Если гному осталось больше переходов, он оказывается на месте сразу. */
const mostTrips = 2;

/** Чужой шаг, который нужно сделать раньше этого, потому что он о том же кубе или месте. */
function findEarlier(gnomes: readonly Gnome[], gnome: Gnome, { order, keys }: Step) {
  const isEarlier = (step: Step) =>
    step.order < order && step.keys.some((key) => keys.includes(key));
  return gnomes
    .filter((other) => other !== gnome)
    .flatMap((other) => other.steps.filter(isEarlier).map((step) => ({ other, step })))[0];
}

const isDoorBusy = (gnomes: readonly Gnome[], gnome: Gnome) =>
  gnomes.some(
    (other) => other.isInside && distanceBetween(other.position, gnome.position) < leastGap,
  );

/** Ждёт ли гном, пока другие уйдут или сделают своё дело. */
function mustWait(gnomes: readonly Gnome[], gnome: Gnome, step: Step): boolean {
  if (findEarlier(gnomes, gnome, step)) return true;
  if (step.kind !== StepKind.enter) return false;
  // Гном входит, только когда ему есть куда идти, иначе он загородил бы дверь.
  const [, next] = gnome.steps;
  return isDoorBusy(gnomes, gnome) || (next !== undefined && mustWait(gnomes, gnome, next));
}

/** Делает первый шаг очереди до конца. Если это переход, гном сразу стоит на месте. */
function perform(hall: CrewHall, gnome: Gnome, step: Step) {
  gnome.steps.shift();
  switch (step.kind) {
    case StepKind.enter:
      gnome.isInside = true;
      gnome.cube = step.cube;
      if (step.cube !== undefined) liftCube(hall, step.cube);
      break;
    case StepKind.rise:
      standAt(gnome, seatAt(hall.plan, step.seat).approach);
      break;
    case StepKind.go:
      gnome.walk = undefined;
      standAt(gnome, step.spot);
      break;
    case StepKind.take:
      gnome.cube = step.taskNumber;
      liftCube(hall, step.taskNumber);
      break;
    case StepKind.put:
    case StepKind.appear:
      gnome.cube = undefined;
      putCube(hall, step.taskNumber, step.place);
      break;
    case StepKind.remove:
      gnome.cube = undefined;
      hall.cubes.delete(step.taskNumber);
      break;
    case StepKind.sit:
      standAt(gnome, seatAt(hall.plan, step.seat).seat);
      break;
    case StepKind.leave:
      hall.gnomes = hall.gnomes.filter((other) => other !== gnome);
      break;
  }
}

/** Делает подряд все шаги, для которых не нужно идти или ждать, и отправляет гнома в путь. */
function work(hall: CrewHall, gnome: Gnome, time: number) {
  let [step] = gnome.steps;
  while (step && !gnome.walk && !mustWait(hall.gnomes, gnome, step)) {
    if (step.kind === StepKind.go && distanceBetween(gnome.position, step.spot) > 0) {
      startWalk(gnome, step.spot, hall.floor, time);
    } else {
      perform(hall, gnome, step);
    }
    [step] = gnome.steps;
  }
}

// Requirement: scene/walking / Сцена догоняет данные
/** Делает все шаги гнома до этого включительно, а вместе с ними чужие шаги, которых они ждут. */
function catchUp(hall: CrewHall, gnome: Gnome, last: Step) {
  const count = gnome.steps.indexOf(last) + 1;
  for (const step of gnome.steps.slice(0, count)) {
    let earlier = findEarlier(hall.gnomes, gnome, step);
    while (earlier) {
      catchUp(hall, earlier.other, earlier.step);
      earlier = findEarlier(hall.gnomes, gnome, step);
    }
    perform(hall, gnome, step);
  }
}

const isLate = ({ steps }: Gnome) =>
  steps.filter(({ kind }) => kind === StepKind.go).length > mostTrips;

/** Проживает в зале это время. `time` говорит, который теперь миг. */
export function live(hall: CrewHall, seconds: number, time: number) {
  for (const gnome of hall.gnomes.filter(isLate)) {
    const last = gnome.steps.at(-1);
    if (last) catchUp(hall, gnome, last);
  }
  for (const gnome of hall.gnomes) work(hall, gnome, time);
  moveWalkers(
    hall.gnomes.filter(({ isInside }) => isInside),
    seconds,
  );
  for (const gnome of hall.gnomes) work(hall, gnome, time);
  arrangeLooseCubes(hall);
}
