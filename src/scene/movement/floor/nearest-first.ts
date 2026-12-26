/** Очередь, которая всегда отдаёт клетку с наименьшей оценкой. Устроена как двоичная куча. */
export function createNearestFirst() {
  const cells: number[] = [];
  const scores: number[] = [];

  const scoreAt = (index: number) => scores[index] ?? Number.POSITIVE_INFINITY;

  function swap(first: number, second: number) {
    [cells[first], cells[second]] = [cells[second] ?? 0, cells[first] ?? 0];
    [scores[first], scores[second]] = [scoreAt(second), scoreAt(first)];
  }

  function add(cell: number, score: number) {
    let index = cells.push(cell) - 1;
    scores.push(score);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (scoreAt(parent) <= scoreAt(index)) return;
      swap(parent, index);
      index = parent;
    }
  }

  function sinkFirst() {
    let index = 0;
    while (true) {
      const left = 2 * index + 1;
      const child = scoreAt(left + 1) < scoreAt(left) ? left + 1 : left;
      if (scoreAt(child) >= scoreAt(index)) return;
      swap(child, index);
      index = child;
    }
  }

  /** Забирает клетку с наименьшей оценкой. */
  function take(): number | undefined {
    if (cells.length > 1) swap(0, cells.length - 1);
    scores.pop();
    const nearest = cells.pop();
    if (cells.length > 1) sinkFirst();
    return nearest;
  }
  return { add, take };
}
