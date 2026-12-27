import type { ValueOf } from "../shared/named-values.ts";

/** Предметы, которые план цеха просит поставить. Чем их показать, решает набор моделей. */
export const propRoles = [
  "floor",
  "wall",
  "window",
  "doorway",
  "workbench",
  "sofa",
  "armchair",
  "catBed",
  "arbiterSeat",
  "waitingRug",
  "statusSign",
  "banner",
  "taskCube",
  "escalationSign",
  "infraSign",
  "checkpointSign",
] as const;
export type PropRole = (typeof propRoles)[number];

/** Знаки над ждущими кубами: по одному на причину остановки. */
export type SignRole = Extract<PropRole, "escalationSign" | "infraSign" | "checkpointSign">;

/** Виды персонажей, для которых набор даёт модели. */
export const actorRoles = ["worker", "judge", "arbiter", "kitten"] as const;
export type ActorRole = (typeof actorRoles)[number];

/** Персонажи, у которых в наборе одна модель. У котёнка их несколько, по одной на окрас. */
export const singleModelRoles = ["worker", "judge", "arbiter"] as const satisfies ActorRole[];
export type SingleModelRole = (typeof singleModelRoles)[number];

// Requirement: scene/model-actions / Список действий
/** Всё, что умеет показывать персонаж. Каким движением, решает паспорт его модели. */
export const Action = {
  stand: "stand",
  walk: "walk",
  carryCube: "carryCube",
  workAtBench: "workAtBench",
  workOnFloor: "workOnFloor",
  restSitting: "restSitting",
  waitAtCube: "waitAtCube",
  check: "check",
  choose: "choose",
  approve: "approve",
  refuse: "refuse",
  sleep: "sleep",
  jump: "jump",
} as const;
export type Action = ValueOf<typeof Action>;
