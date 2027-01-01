import type { Chart } from "../model-description.ts";
import type { FlatChart } from "./flat-chart.ts";

/** Лоскут, который знает, насколько подробной должна быть его картинка. */
type DetailedChart = FlatChart & Pick<Chart, "detail">;

/** Отрезок верхней границы занятого места: где начинается, на какой высоте и какой длины. */
type Ledge = [from: number, height: number, width: number];

/** Масштаб, который подойдёт всегда, и масштаб, который заведомо велик. */
const Scale = { smallest: 10, largest: 6000 } as const;
const attempts = 22;

/** На какой высоте встанет лоскут шириной `width`, если его левый край стоит на отрезке `index`. */
function heightAt(ledges: Ledge[], index: number, width: number): number {
  let height = 0;
  let left = width;
  for (let at = index; left > 0; at++) {
    const [, top, length] = ledges[at] as Ledge;
    height = Math.max(height, top);
    left -= length;
  }
  return height;
}

/** Самое низкое место, где помещается лоскут. Из одинаковых берёт левое. */
function findPlace(ledges: Ledge[], width: number, size: number) {
  let lowest: { x: number; y: number } | undefined;
  for (const [index, [x]] of ledges.entries()) {
    if (x + width > size) break;
    const y = heightAt(ledges, index, width);
    if (!lowest || y < lowest.y) lowest = { x, y };
  }
  return lowest;
}

/** Соседние отрезки одной высоты становятся одним. */
function joinLevel(ledges: Ledge[]): Ledge[] {
  const joined: Ledge[] = [];
  for (const ledge of ledges) {
    const last = joined.at(-1);
    if (last && last[1] === ledge[1]) last[2] += ledge[2];
    else joined.push(ledge);
  }
  return joined;
}

/** Граница занятого места после того, как на неё положили лоскут. */
function raise(ledges: Ledge[], [x, height, width]: Ledge): Ledge[] {
  const end = x + width;
  const raised: Ledge[] = [[x, height, width]];
  for (const ledge of ledges) {
    const [from, top, length] = ledge;
    const to = from + length;
    if (to <= x || from >= end) {
      raised.push(ledge);
      continue;
    }
    if (from < x) raised.push([from, top, x - from]);
    if (to > end) raised.push([end, top, to - end]);
  }
  return joinLevel(raised.sort((a, b) => a[0] - b[0]));
}

/** Пробует уложить все лоскуты в одном масштабе. Если они не помещаются, отдаёт `undefined`. */
function placeAll(charts: DetailedChart[], scale: number, size: number, gap: number) {
  const places = new Map<DetailedChart, { x: number; y: number }>();
  let ledges: Ledge[] = [[0, 0, size]];
  for (const chart of charts) {
    const width = Math.ceil(chart.width * chart.detail * scale) + gap * 2;
    const height = Math.ceil(chart.height * chart.detail * scale) + gap * 2;
    const place = findPlace(ledges, width, size);
    if (!place || place.y + height > size) return undefined;
    places.set(chart, { x: place.x + gap, y: place.y + gap });
    ledges = raise(ledges, [place.x, place.y + height, width]);
  }
  return places;
}

/**
 * Укладывает лоскуты на квадратную картинку в самом крупном масштабе, при котором помещаются все.
 * Отдаёт их в прежнем порядке с местом и масштабом.
 */
export function pack(charts: DetailedChart[], size: number, gap: number): Chart[] {
  const tallestFirst = [...charts].sort((a, b) => b.height * b.detail - a.height * a.detail);
  let scale: number = Scale.smallest;
  let tooLarge: number = Scale.largest;
  let places = placeAll(tallestFirst, scale, size, gap);
  for (let attempt = 0; attempt < attempts; attempt++) {
    const middle = (scale + tooLarge) / 2;
    const found = placeAll(tallestFirst, middle, size, gap);
    if (found) {
      scale = middle;
      places = found;
    } else tooLarge = middle;
  }
  return charts.map((chart) => {
    const place = places?.get(chart);
    if (!place) throw new Error("лоскуты не помещаются на картинку");
    return { ...chart, ...place, scale: chart.detail * scale };
  });
}
