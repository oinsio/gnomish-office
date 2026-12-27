/** Набор моделей, каким его видит очередь: код и окрасы котёнка по порядку. */
type SetWithCoats = { code: string; coats: readonly { code: string }[] };

/** Сохранённые очереди по кодам наборов. Каждую проверяет `readCoatOrder`. */
export type SavedCoatOrders = Record<string, unknown>;

// Requirement: ui/look-settings / Очередь окрасов сохраняется
/** Очередь окрасов этого набора. В ней нет повторов и окрасов, которых в наборе нет. */
export function readCoatOrder(
  saved: SavedCoatOrders | undefined,
  { code, coats }: SetWithCoats,
): string[] {
  const order: unknown = saved?.[code];
  if (!Array.isArray(order)) return [];
  const known = order.filter((coat) => coats.some((own) => own.code === coat));
  return [...new Set<string>(known)];
}

/** Меняет местами окрас и его соседа: следующего при шаге 1 и предыдущего при шаге -1. */
export function moveCoat(order: readonly string[], coat: string, step: 1 | -1): string[] {
  const from = order.indexOf(coat);
  const neighbour = order[from + step];
  if (neighbour === undefined) return [...order];
  return order.with(from, neighbour).with(from + step, coat);
}
