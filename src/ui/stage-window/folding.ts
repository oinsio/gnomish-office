/** Какие разделы и блоки окна развёрнуты. Здесь лежат их имена, например `worker/settings`. */
export type Unfolded = ReadonlySet<string>;

export const nothingUnfolded: Unfolded = new Set();

export function toggle(unfolded: Unfolded, id: string): Unfolded {
  const next = new Set(unfolded);
  if (!next.delete(id)) next.add(id);
  return next;
}

export const isEverythingUnfolded = (unfolded: Unfolded, all: readonly string[]): boolean =>
  all.every((id) => unfolded.has(id));

// Requirement: ui/stage-window / Развернуть и свернуть всё
/** Разворачивает всё, а если развёрнуто уже всё, сворачивает. */
export const toggleEverything = (unfolded: Unfolded, all: readonly string[]): Unfolded =>
  isEverythingUnfolded(unfolded, all) ? nothingUnfolded : new Set([...unfolded, ...all]);
