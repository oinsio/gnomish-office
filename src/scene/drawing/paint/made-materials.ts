import type { Material } from "three";

/** То, что уже сделано из материалов моделей. У каждого материала своё под каждым ключом. */
export type MadeMaterials<Made> = WeakMap<Material, Map<string, Made>>;

/** Отдаёт готовое, а если его ещё нет, готовит и запоминает. */
export function findOrMake<Made>(
  store: MadeMaterials<Made>,
  source: Material,
  key: string,
  make: () => Made,
): Made {
  const known = store.get(source) ?? new Map<string, Made>();
  store.set(source, known);
  const ready = known.get(key) ?? make();
  known.set(key, ready);
  return ready;
}
