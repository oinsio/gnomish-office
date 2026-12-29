import type { Stage } from "../../workshop/pipeline.ts";
import { type BenchPlace, type CheckedPlace, placeAtBench, placeOnFloor } from "./gnome-places.ts";
import { type Area, type Hall, type Placement, spread, Turn } from "./placement.ts";

/** Участок этапа. Мест на полу столько же, сколько верстаков. */
export type Station = {
  name: string;
  area: Area;
  benches: BenchPlace[];
  floorSeats: CheckedPlace[];
  /** Место подписи на полу. */
  label: Area;
};

const benchStep = { x: 3.2, z: 3.7 };
/** Свободный пол вокруг верстаков участка. */
const stationMargin = 1;
/** Глубина подписи на полу. */
const labelDepth = 1.35;
/** Насколько участок глубже из-за подписи. Остальное место для неё даёт свободный пол. */
const depthForLabel = 0.6;
/** Проход между соседними участками. */
const aisle = 1.2;
/** Во сколько раз зал шире, чем глубже, чтобы он хорошо ложился в кадр. */
const goodShape = 1.6;

type Grid = { columns: number; rows: number };

/** Сетка, форма которой ближе всего к форме кадра. */
function chooseGrid(count: number, cell: { width: number; depth: number }): Grid {
  const grids = Array.from({ length: count }, (_, index) => ({
    columns: index + 1,
    rows: Math.ceil(count / (index + 1)),
  }));
  const sizeOf = ({ columns, rows }: Grid) =>
    Math.max(columns * cell.width, rows * cell.depth * goodShape);
  return grids.reduce((best, grid) => (sizeOf(grid) < sizeOf(best) ? grid : best));
}

const gridSize = (count: number, step: number) => count * step - aisle;

/** Подпись лежит у ближнего края участка, перед местами работников. */
const placeLabel = ({ x, z, width, depth }: Area): Area => ({
  x,
  z: z + (depth - labelDepth) / 2,
  width,
  depth: labelDepth,
});

/** Участки одного размера, расставленные рядами. Середина сетки стоит в начале координат. */
export function arrangeStations(stages: readonly Stage[], workbenches: number) {
  const benches = chooseGrid(workbenches, { width: benchStep.x, depth: benchStep.z });
  const width = benches.columns * benchStep.x + stationMargin;
  const depth = benches.rows * benchStep.z + stationMargin + depthForLabel;
  const step = { width: width + aisle, depth: depth + aisle };
  const { columns, rows } = chooseGrid(stages.length, step);
  const rowPlaces = spread(rows, step.depth);

  const areas = rowPlaces.flatMap((z, row) => {
    const inRow = stages.slice(row * columns, (row + 1) * columns);
    const places = spread(inRow.length, step.width);
    // Каждый второй ряд идёт обратно, поэтому следующий участок всегда рядом с прежним.
    if (row % 2 === 1) places.reverse();
    return inRow.map(({ name }, index) => ({
      name,
      area: { x: places[index] ?? 0, z, width, depth },
    }));
  });

  const placeWorkbenches = (area: Area): Placement[] =>
    spread(benches.rows, benchStep.z, area.z - depthForLabel / 2)
      .flatMap((z) => spread(benches.columns, benchStep.x, area.x).map((x) => ({ x, z })))
      .slice(0, workbenches)
      .map((place) => ({ role: "workbench", ...place, turn: Turn.toNear }));

  const furnished = areas.map((station) => ({
    ...station,
    workbenches: placeWorkbenches(station.area),
  }));
  const stations = furnished.map(
    ({ name, area, workbenches }): Station => ({
      name,
      area,
      benches: workbenches.map(placeAtBench),
      floorSeats: workbenches.map(placeOnFloor),
      label: placeLabel(area),
    }),
  );
  const size: Hall = { width: gridSize(columns, step.width), depth: gridSize(rows, step.depth) };
  return { stations, workbenches: furnished.flatMap((station) => station.workbenches), size };
}
