import type { TFunction } from "i18next";
import { luminaryOf } from "../../scene/look.ts";
import { type PropRole, propRoles } from "../../scene/roles.ts";
import type { SceneOrder } from "../../scene/scene-order.ts";
import type { FloorPlan } from "../../scene/workshop-plan.ts";
import type { AccentColor } from "../preferences/preferences.ts";
import { labelStation } from "./station-label.ts";

/** Словесное описание цеха для программы чтения с экрана. */
export type WorkshopDescription = {
  title: string;
  stationsTitle: string;
  stations: string[];
  facts: string[];
};

/** Предметы, которых в зале по одному. */
const singleThings: PropRole[] = ["waitingRug", "banner"];

/** Подписи участков в порядке этапов. Название этапа не переводится. */
const labelStations = ({ stations }: FloorPlan) =>
  stations.map(({ name }, index) => labelStation(name, index));

function describePlaces({ places, furniture }: FloorPlan, t: TFunction): string[] {
  const countOf = (role: PropRole) => furniture.filter((thing) => thing.role === role).length;
  return [
    t("workshop.description.benches", { count: places.workbenchesPerStation }),
    t("workshop.description.sofas", { number: countOf("sofa") }),
    t("workshop.description.armchairs", { number: countOf("armchair") }),
    t("workshop.description.restSpots", { number: places.restSpots }),
    t("workshop.description.judgeSeats", { number: places.judgeSeats }),
    t("workshop.description.catBeds", { number: places.catBeds }),
    t("workshop.description.arbiterSeats", { number: places.arbiterSeats }),
    t("workshop.description.waitingSpots", { number: places.waitingSpots }),
  ];
}

type DescribedLook = { setName: string; accentColor: AccentColor };

// Requirement: scene/workshop-hall / Цех для программы чтения с экрана
export function describeWorkshop(
  { plan, passports, theme, daytime }: SceneOrder,
  { setName, accentColor }: DescribedLook,
  t: TFunction,
): WorkshopDescription {
  const nameThings = (roles: readonly PropRole[]) =>
    roles.map((role) => t(`workshop.thing.${role}`)).join(", ");
  const painted = propRoles.filter((role) => passports[role].accentParts.length > 0);
  return {
    title: t("workshop.description.title"),
    stationsTitle: t("workshop.description.stations"),
    stations: labelStations(plan),
    facts: [
      ...describePlaces(plan, t),
      t("workshop.description.others", { things: nameThings(singleThings) }),
      t("workshop.description.modelSet", { name: setName }),
      t("workshop.description.daytime", { name: t(`workshop.daytime.${daytime}`) }),
      t("workshop.description.theme", { name: t(`workshop.theme.${theme}`) }),
      t("workshop.description.accentColor", { name: t(`workshop.accentColor.${accentColor}`) }),
      ...(painted.length > 0
        ? [t("workshop.description.painted", { things: nameThings(painted) })]
        : []),
      t("workshop.description.landscape", {
        sky: t(`workshop.sky.${daytime}`),
        light: t(`workshop.light.${luminaryOf(daytime)}`),
      }),
    ],
  };
}
