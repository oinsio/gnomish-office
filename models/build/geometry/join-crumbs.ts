import type { Patch, Patchwork } from "./patchwork.ts";

/** Лоскут из стольких треугольников слишком мал и отходит соседям. */
const crumbFaces = 6;
/** К соседу, который смотрит ещё дальше в сторону, крошку не присоединяем. */
const smallestLikeness = 0.22;
/** После каждого круга часть крошек становится больше, поэтому кругов несколько. */
const rounds = 4;

/** Соседние лоскуты и число общих с ними рёбер, по порядку номеров. */
function countSharedEdges({ faces, ownerOf }: Patchwork, crumb: Patch) {
  const shared = new Map<Patch, number>();
  for (const next of crumb.faces.flatMap(faces.neighboursOf)) {
    const neighbour = ownerOf(next);
    if (neighbour !== crumb) shared.set(neighbour, (shared.get(neighbour) ?? 0) + 1);
  }
  return [...shared].sort(([a], [b]) => a.number - b.number);
}

/** Сосед, к которому лучше всего присоединить крошку: общих рёбер больше, и смотрит он похоже. */
function findHost(patchwork: Patchwork, crumb: Patch): Patch | undefined {
  let host: Patch | undefined;
  let best = -1;
  for (const [neighbour, edges] of countSharedEdges(patchwork, crumb)) {
    const likeness = Math.min(...crumb.faces.map((face) => patchwork.likeness(neighbour, face)));
    if (likeness > smallestLikeness && edges + likeness > best) {
      best = edges + likeness;
      host = neighbour;
    }
  }
  return host;
}

const isCrumb = ({ faces }: Patch) => faces.length > 0 && faces.length <= crumbFaces;

function joinOnce(patchwork: Patchwork) {
  // Лоскут мог вырасти, пока мы шли к нему, поэтому крошка ли он, спрашиваем на месте.
  for (const patch of patchwork.patches) {
    const host = isCrumb(patch) ? findHost(patchwork, patch) : undefined;
    if (!host) continue;
    for (const face of patch.faces) patchwork.take(host, face);
    patch.faces = [];
  }
}

/** Крошечные лоскуты отдаёт соседям, иначе поверхность распадётся на пыль. */
export function joinCrumbs(patchwork: Patchwork) {
  for (let round = 0; round < rounds; round++) joinOnce(patchwork);
}
