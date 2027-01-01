type Priced = { cost: number };

/**
 * Очередь, из которой первым выходит самый дешёвый элемент. Внутри это двоичная куча: элемент номер
 * `i` не дороже элементов `2i + 1` и `2i + 2`.
 */
export function createCheapestFirst<T extends Priced>() {
  const heap: T[] = [];
  const at = (index: number) => heap[index] as T;

  function add(item: T) {
    let place = heap.length;
    while (place > 0) {
      const parent = (place - 1) >> 1;
      if (at(parent).cost <= item.cost) break;
      heap[place] = at(parent);
      place = parent;
    }
    heap[place] = item;
  }

  /** Дешёвый из двух элементов под местом `place`. Если их нет, отдаёт `undefined`. */
  function cheaperChild(place: number): number | undefined {
    const left = 2 * place + 1;
    if (left >= heap.length) return undefined;
    const right = left + 1;
    return right < heap.length && at(right).cost < at(left).cost ? right : left;
  }

  /** Ставит элемент в начало и опускает его, пока под ним есть элементы дешевле. */
  function sinkFromTop(item: T) {
    let place = 0;
    for (;;) {
      const child = cheaperChild(place);
      if (child === undefined || at(child).cost >= item.cost) break;
      heap[place] = at(child);
      place = child;
    }
    heap[place] = item;
  }

  function take(): T | undefined {
    const cheapest = heap[0];
    const last = heap.pop();
    if (last && heap.length > 0) sinkFromTop(last);
    return cheapest;
  }

  return { add, take };
}
