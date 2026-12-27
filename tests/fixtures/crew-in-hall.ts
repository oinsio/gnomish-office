import { type Crew, createCrew } from "../../src/scene/movement/crew.ts";
import type { Wardrobe } from "../../src/scene/movement/kitten-coats.ts";
import { type Staging, stageWorkshop } from "../../src/scene/movement/staging.ts";
import type { ActorRole } from "../../src/scene/roles.ts";
import type { WorkshopSituation } from "../../src/workshop/workshop-situation.ts";
import { planWith, situationWith } from "./situations.ts";

const frame = 1 / 60;
const oneCoat: Wardrobe = { coats: ["ginger"], coatOrder: [], chance: () => 0 };

/** Между двумя делами персонаж может постоять кадр или два. Глаз этого не видит. */
const blink = 2.5 / 60;

type ShownPart = { action: string; seconds: number };

/** Склеивает соседние части с одним действием. */
function joinSame(parts: ShownPart[]) {
  const joined: ShownPart[] = [];
  for (const part of parts) {
    const last = joined.at(-1);
    if (last?.action === part.action) last.seconds += part.seconds;
    else joined.push({ ...part });
  }
  return joined;
}

/** Идёт ли кто-нибудь из гномов или ждёт, чтобы пойти дальше. */
const isAnyoneOnWay = (crew: Crew) =>
  crew.characters().some(({ action }) => ["walk", "carryCube", "stand"].includes(action));

/** Ведёт время и записывает по порядку, что и сколько секунд показывает первый персонаж роли. */
function watchRole(crew: Crew, wanted: ActorRole, seconds: number) {
  const shown: ShownPart[] = [];
  for (let time = 0; time < seconds; time += frame) {
    crew.advance(frame);
    const action = crew.characters().find(({ role }) => role === wanted)?.action ?? "gone";
    const last = shown.at(-1);
    if (last?.action === action) last.seconds += frame;
    else shown.push({ action, seconds: frame });
  }
  return joinSame(shown.filter((part) => part.seconds > blink));
}

/** Открывает цех с такими участками и обстановкой и даёт тесту самому вести время. */
export function openCrew(
  stageCount: number,
  first: Partial<WorkshopSituation>,
  workLimit = 10,
  wardrobe: Wardrobe = oneCoat,
) {
  let plan = planWith(stageCount, workLimit);
  let staging: Staging | undefined;
  const crew: Crew = createCrew(wardrobe);

  function learn(situation: Partial<WorkshopSituation>) {
    staging = stageWorkshop(situationWith(situation), plan, staging);
    crew.show(staging, plan);
  }

  /** Перестраивает зал под другое число участков. */
  function rebuild(nextStageCount: number, situation: Partial<WorkshopSituation>) {
    plan = planWith(nextStageCount, workLimit);
    staging = undefined;
    learn(situation);
  }

  const cubeOf = (number: string) => crew.cubes().find(({ taskNumber }) => taskNumber === number);
  const gnomeWith = (number: string) => crew.characters().find(({ cube }) => cube === number);
  const gnomeAt = (spot: { x: number; z: number } | undefined) =>
    crew.characters().find(({ position }) => position.x === spot?.x && position.z === spot?.z);

  /** Есть ли у этого места персонаж роли. Котёнок с места у верстака сразу прыгает. */
  const isNear = (role: ActorRole, spot: { x: number; z: number } | undefined) =>
    ofRole(role).some(
      ({ position: { x, z } }) => Math.hypot(x - (spot?.x ?? 0), z - (spot?.z ?? 0)) < 0.1,
    );
  const ofRole = (wanted: ActorRole) => crew.characters().filter(({ role }) => role === wanted);

  const watch = (role: ActorRole, seconds: number) => watchRole(crew, role, seconds);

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
    ofRole,
    isNear,
    watch,
    waitUntil,
    isAnyoneOnWay: () => isAnyoneOnWay(crew),
    /** Ведёт время, пока все не придут на места. */
    settle(limitSeconds?: number) {
      // Новички входят в дверь только с ходом времени.
      crew.advance(frame);
      waitUntil(isCalm, limitSeconds);
    },
    actions: () => crew.characters().map(({ action }) => action),
    get staging() {
      if (!staging) throw new Error("Цех ещё ничего не показывает");
      return staging;
    },
    get plan() {
      return plan;
    },
  };
}
