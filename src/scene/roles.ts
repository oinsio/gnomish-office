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

/**
 * Черты облика гнома. Какие из них есть в наборе и какие у них значения, решает сам набор. Новому
 * гному значения достаются в этом порядке.
 */
export const traits = [
  "hairdo",
  "hairColor",
  "goggles",
  "glass",
  "iris",
  "shirt",
  "apron",
  "back",
  "gloves",
  "boots",
] as const;
export type Trait = (typeof traits)[number];

/** Чем один гном отличается от другого: модель и значения черт. */
export type Appearance = {
  /** Название модели гнома. */
  model: string;
  /** Без значения `hairColor` гном носит свой цвет волос. */
  values: Partial<Record<Trait, string>>;
};

/** Одна черта, из значений которой выбирают облик. */
type ChosenTrait = {
  trait: Trait;
  values: readonly string[];
  /** Со значениями каких черт эту черту не видно. */
  unseenWith: Partial<Record<Trait, readonly string[]>>;
};

/** Из чего складывается облик. Имён файлов и частей здесь нет. */
export type AppearanceChoices = {
  /** Модели гномов и значения черт, которые им подходят. Не названная черта не ограничена. */
  models: readonly { name: string; suits: Partial<Record<Trait, readonly string[]>> }[];
  traits: readonly ChosenTrait[];
  /** То же для ролей. */
  outfits: Record<SingleModelRole, Partial<Record<Trait, readonly string[]>>>;
};
