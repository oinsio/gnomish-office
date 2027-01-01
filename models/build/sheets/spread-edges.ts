/** Что известно о точке картинки. Числа сравнивают: занятое своим лоскутом важнее его края. */
export const Coverage = { empty: 0, edge: 1, own: 2, spread: 3 } as const;

/** Соседние точки квадратной картинки: слева, справа, сверху и снизу. */
function forEachNeighbour(at: number, size: number, visit: (neighbour: number) => void) {
  const x = at % size;
  const y = Math.floor(at / size);
  if (x > 0) visit(at - 1);
  if (x < size - 1) visit(at + 1);
  if (y > 0) visit(at - size);
  if (y < size - 1) visit(at + size);
}

function findFreeEdge(mask: Uint8Array, size: number): number[] {
  const edge: number[] = [];
  for (let at = 0; at < mask.length; at++) {
    if (mask[at]) continue;
    let isBeside = false;
    forEachNeighbour(at, size, (neighbour) => {
      if (mask[neighbour]) isBeside = true;
    });
    if (isBeside) edge.push(at);
  }
  return edge;
}

/**
 * Продолжает краску за края лоскутов. Без этого на уменьшенной картинке вдоль швов видна пустота.
 * Меняет `mask` и `maps` на месте. Один проход расширяет краску на одну точку.
 */
export function spreadEdges(mask: Uint8Array, size: number, maps: Uint8Array[], passes: number) {
  /** Красит точку средним цветом её закрашенных соседей. */
  function fill(at: number): boolean {
    const painted: number[] = [];
    forEachNeighbour(at, size, (neighbour) => {
      if (mask[neighbour]) painted.push(neighbour);
    });
    if (painted.length === 0) return false;
    for (const map of maps) {
      for (let channel = 0; channel < 3; channel++) {
        const sum = painted.reduce((total, from) => total + (map[from * 3 + channel] as number), 0);
        map[at * 3 + channel] = sum / painted.length;
      }
    }
    return true;
  }

  let edge = findFreeEdge(mask, size);
  for (let pass = 0; pass < passes && edge.length > 0; pass++) {
    const filled = edge.filter(fill);
    // Отмечаем точки после прохода, поэтому порядок точек внутри прохода ничего не меняет.
    for (const at of filled) mask[at] = Coverage.spread;
    const next = new Set<number>();
    for (const at of filled) {
      forEachNeighbour(at, size, (neighbour) => {
        if (!mask[neighbour]) next.add(neighbour);
      });
    }
    edge = [...next];
  }
}
