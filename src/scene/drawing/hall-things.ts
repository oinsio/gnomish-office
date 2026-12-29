import type { Object3D } from "three";
import { type HallThing, isSameThing, ThingKind } from "../thing-choice.ts";
import type { createCrewDrawing } from "./crew-drawing.ts";
import type { StationLabels } from "./station-label.ts";
import { type Look, pickThing } from "./thing-picking.ts";

/** Зал, который сейчас нарисован. После перестройки он другой. */
type DrawnHall = { labels: StationLabels; hall: { group: Object3D } };

const nameOf = (thing: HallThing | undefined, kind: HallThing["kind"]) =>
  thing?.kind === kind ? thing.name : undefined;

/** Кубы и подписи участков, которые можно выбрать и обвести. */
export function createHallThings(
  crew: ReturnType<typeof createCrewDrawing>,
  drawnHall: () => DrawnHall,
  noticeOutline: (thing: HallThing | undefined) => void,
) {
  let outlined: HallThing | undefined;

  const isInHall = ({ kind, name }: HallThing) =>
    kind === ThingKind.cube ? crew.cubes().has(name) : drawnHall().labels.plates.has(name);

  function pick(look: Look) {
    const { labels, hall } = drawnHall();
    const obstacles = [...crew.obstacles, hall.group];
    return pickThing({ cubes: crew.cubes(), stationLabels: labels.plates, obstacles }, look);
  }

  /** Вызывается перед каждым кадром, поэтому обводка есть и у подписей перестроенного зала. */
  function outline(thing: HallThing | undefined) {
    crew.outline(nameOf(thing, ThingKind.cube));
    drawnHall().labels.outline(nameOf(thing, ThingKind.stationLabel));
    if (isSameThing(thing, outlined)) return;
    outlined = thing;
    noticeOutline(thing);
  }

  return { isInHall, pick, outline };
}
