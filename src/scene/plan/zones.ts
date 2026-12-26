import { countSpotRows, spotStep } from "./gnome-places.ts";
import { type Area, type Placement, spread, Turn } from "./placement.ts";
import type { Places } from "./places.ts";

/** Зона вместе с мебелью. Мебель стоит относительно середины зоны. */
export type Zone = { width: number; depth: number; furniture: Placement[] };

/** Ряд мебели, в котором у каждого предмета одинаковый отрезок зоны. */
type Row = Pick<Placement, "role" | "x" | "turn"> & { count: number };

const checkersWidth = 7;
const judgeStep = 2.6;
const arbiterStep = 2.8;
const besideWall = -2;
const awayFromWall = 1.7;

const placeRow = ({ role, x, turn, count }: Row, step: number, middle: number): Placement[] =>
  spread(count, step, middle).map((z) => ({ role, x, z, turn }));

/** Кресла судей у стены, перед ними лежанки котят, а ближе к двери места арбитров. */
export function arrangeCheckers({ judgeSeats, catBeds, arbiterSeats }: Places): Zone {
  const restDepth = Math.max(judgeSeats, catBeds) * judgeStep;
  const depth = restDepth + arbiterSeats * arbiterStep;
  const restMiddle = (restDepth - depth) / 2;
  const arbiterMiddle = restDepth / 2;
  const turn = Turn.toRight;
  return {
    width: checkersWidth,
    depth,
    furniture: [
      ...placeRow(
        { role: "armchair", x: besideWall, turn, count: judgeSeats },
        judgeStep,
        restMiddle,
      ),
      ...placeRow({ role: "catBed", x: awayFromWall, turn, count: catBeds }, judgeStep, restMiddle),
      ...placeRow(
        { role: "arbiterSeat", x: besideWall, turn, count: arbiterSeats },
        arbiterStep,
        arbiterMiddle,
      ),
    ],
  };
}

const restWidth = 6.4;
const cornerStep = 6.6;
const sofaPlace = 2.1;
const armchairPlace = { x: -1.2, z: 2.2 };

/** В каждом уголке диван у стены и два кресла, повёрнутые друг к другу. */
export function arrangeRest({ restCorners }: Places): Zone {
  const depth = restCorners * cornerStep;
  const corner = (z: number): Placement[] => [
    { role: "sofa", x: sofaPlace, z, turn: Turn.toLeft },
    { role: "armchair", x: armchairPlace.x, z: z - armchairPlace.z, turn: Turn.toNear },
    { role: "armchair", x: armchairPlace.x, z: z + armchairPlace.z, turn: Turn.toFar },
  ];
  return { width: restWidth, depth, furniture: spread(restCorners, cornerStep).flatMap(corner) };
}

/** Ковёр самого широкого набора занимает почти четыре метра. */
const rugDepth = 4;

/** Ковёр посередине зоны, а места ожидания вокруг него и на нём. */
export function arrangeWaiting({ waitingSpots }: Places): Zone {
  const depth = Math.max(rugDepth, countSpotRows(waitingSpots) * spotStep.z);
  return {
    width: restWidth,
    depth,
    furniture: [{ role: "waitingRug", x: 0, z: 0, turn: Turn.toNear }],
  };
}

/** Ставит зону серединой в эту точку зала. */
export function placeZone({ width, depth, furniture }: Zone, x: number, z: number) {
  const area: Area = { x, z, width, depth };
  return {
    area,
    furniture: furniture.map((item) => ({ ...item, x: item.x + x, z: item.z + z })),
  };
}
