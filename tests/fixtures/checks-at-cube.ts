import type { StageWork } from "../../src/workshop/stage-progress.ts";
import type { CheckOutcome, ConsultVerdict } from "../../src/workshop/task-observation.ts";
import { openCrew } from "./crew-in-hall.ts";
import { atStation, restingOnly } from "./situations.ts";

export type Hall = ReturnType<typeof openCrew>;
export type Keeper = "kitten" | "judge";
export type Work = Partial<StageWork>;

export const checking = (...keepers: Keeper[]) =>
  keepers.map((keeper) => ({ keeper, activity: "checking" }) as const);
export const waiting = (...keepers: Keeper[]) =>
  keepers.map((keeper) => ({ keeper, activity: "waiting" }) as const);
export const finished = (keeper: Keeper, outcomes: CheckOutcome[], attempt = 0) =>
  outcomes.map((outcome) => ({ attempt, keeper, outcome }));

/** Котёнок проверяет, а эти его проверки уже закончились. */
export const kittenBusy = (...outcomes: CheckOutcome[]): Work => ({
  progress: "verifying",
  checkers: checking("kitten"),
  finishedChecks: finished("kitten", outcomes),
});
/** Проверок у котёнка больше нет, и гном вернулся к работе. */
export const kittenDone = (...outcomes: CheckOutcome[]): Work => ({
  finishedChecks: finished("kitten", outcomes),
});
export const judgeBusy = (...outcomes: CheckOutcome[]): Work => ({
  progress: "verifying",
  checkers: checking("judge"),
  finishedChecks: finished("judge", outcomes),
});
export const judgeDone = (...outcomes: CheckOutcome[]): Work => ({
  finishedChecks: finished("judge", outcomes),
});

/** Задача 170 на втором из трёх участков. */
export const task = (work: Work = {}) => ({ tasksAtStations: [atStation("170", 1, work)] });
export const benchIn = ({ plan }: Hall) => plan.stations[1]?.benches[0];

/** Открывает цех, в котором это уже происходит у куба 170. */
export const openAt = (work: Work) => openCrew(3, task(work));

/** Действия по порядку без ходьбы, прыжков и отдыха. */
export const showsOf = <Part extends { action: string }>(shown: Part[]) =>
  shown.filter(({ action }) => ["check", "choose", "approve", "refuse"].includes(action));
export const namesOf = (shown: { action: string }[]) => showsOf(shown).map(({ action }) => action);
/** Сколько секунд длился каждый показ, с точностью до десятой доли. */
export const lengthsOf = (shown: { action: string; seconds: number }[]) =>
  showsOf(shown).map(({ action, seconds }) => `${action} ${seconds.toFixed(1)}`);

/** Сообщает сцене новое о задаче 170 и записывает, что котёнок показывает дальше. */
export function step(hall: Hall, work: Work, seconds: number, role: Keeper = "kitten") {
  hall.learn(task(work));
  return hall.watch(role, seconds);
}
/** Склеивает одинаковые действия, которые записаны подряд в разных кусках. */
export const compress = (names: string[]) =>
  names.filter((name, index) => name !== names[index - 1]);

export const arbiterBusy: Work = { progress: "deciding" };
export const arbiterDone = (...verdicts: ConsultVerdict[]): Work => ({ verdicts });

export const movedOn = { tasksAtStations: [atStation("170", 2)] };
export const isAtDeliver = (hall: Hall) =>
  JSON.stringify(hall.cubeOf("170")?.place) ===
  JSON.stringify({ kind: "bench", stationIndex: 2, index: 0 });

export const namesInOrder = (shown: { action: string }[]) => shown.map(({ action }) => action);

/** Девять попыток подряд не прошли проверку котёнка. */
export const nineRefusals = Array.from({ length: 9 }, (_, attempt) => attempt).flatMap((attempt) =>
  finished("kitten", ["failed"], attempt),
);

/** Задачу много раз подряд вернули на доработку, и у куба накопились показы за сто секунд. */
export function openLate() {
  const hall = openAt({});
  const resting = restingOnly({ kitten: 1 });
  hall.learn({ ...task({ attempt: 9, finishedChecks: nineRefusals }), resting });
  hall.learn({ ...movedOn, resting });
  return hall;
}
