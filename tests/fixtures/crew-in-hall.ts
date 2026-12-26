import { type Crew, createCrew } from "../../src/scene/movement/crew.ts";
import { type Staging, stageWorkshop } from "../../src/scene/movement/staging.ts";
import { buildFloorPlan } from "../../src/scene/plan/floor-plan.ts";
import type { WorkshopSituation } from "../../src/workshop/workshop-situation.ts";
import { manyStages, situationWith } from "./situations.ts";

const frame = 1 / 60;

/** Идёт ли кто-нибудь из гномов или ждёт, чтобы пойти дальше. */
const isAnyoneOnWay = (crew: Crew) =>
  crew.gnomes().some(({ action }) => ["walk", "carryCube", "stand"].includes(action));

/** Открывает цех с такими участками и обстановкой и даёт тесту самому вести время. */
export function openCrew(stageCount: number, first: Partial<WorkshopSituation>, workLimit = 10) {
  let plan = buildFloorPlan(manyStages(stageCount), workLimit);
  let staging: Staging | undefined;
  const crew: Crew = createCrew();

  function learn(situation: Partial<WorkshopSituation>) {
    staging = stageWorkshop(situationWith(situation), plan, staging);
    crew.show(staging, plan);
  }

  /** Перестраивает зал под другое число участков. */
  function rebuild(nextStageCount: number, situation: Partial<WorkshopSituation>) {
    plan = buildFloorPlan(manyStages(nextStageCount), workLimit);
    staging = undefined;
    learn(situation);
  }

  const cubeOf = (number: string) => crew.cubes().find(({ taskNumber }) => taskNumber === number);
  const gnomeWith = (number: string) => crew.gnomes().find(({ cube }) => cube === number);
  const gnomeAt = (spot: { x: number; z: number } | undefined) =>
    crew.gnomes().find(({ position }) => position.x === spot?.x && position.z === spot?.z);

  /** Ведёт время, пока не случится это. Если срок вышел, тест падает. */
  function waitUntil(isTrue: () => boolean, limitSeconds = 40) {
    for (let time = 0; time < limitSeconds; time += frame) {
      if (isTrue()) return;
      crew.advance(frame);
    }
    throw new Error(`За ${limitSeconds} секунд этого не случилось`);
  }
  const isCalm = () => !isAnyoneOnWay(crew) && crew.cubes().every(({ place }) => place);

  learn(first);
  return {
    crew,
    learn,
    rebuild,
    cubeOf,
    gnomeWith,
    gnomeAt,
    waitUntil,
    isAnyoneOnWay: () => isAnyoneOnWay(crew),
    /** Ведёт время, пока все не придут на места. */
    settle(limitSeconds?: number) {
      // Новички входят в дверь только с ходом времени.
      crew.advance(frame);
      waitUntil(isCalm, limitSeconds);
    },
    actions: () => crew.gnomes().map(({ action }) => action),
    get staging() {
      if (!staging) throw new Error("Цех ещё ничего не показывает");
      return staging;
    },
    get plan() {
      return plan;
    },
  };
}
