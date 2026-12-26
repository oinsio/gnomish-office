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
] as const;
export type PropRole = (typeof propRoles)[number];

/** Виды персонажей, для которых набор даёт модели. */
export const actorRoles = ["worker", "judge", "arbiter", "kitten"] as const;
export type ActorRole = (typeof actorRoles)[number];
