import { Color, type Material, type MeshStandardMaterial, type Texture } from "three";
import type { SheetCell } from "../../catalog/picture-sheet.ts";

/** Глаз за стеклом лежит в тени оправы, а блестит вместо него стекло. */
const roughnessBehindGlass = 0.7;

const ready = new WeakMap<Material, Map<string, MeshStandardMaterial>>();

/** Сдвигает общую картинку так, чтобы был виден один рисунок. */
function cutCell(map: Texture, { sheet, name }: SheetCell): Texture {
  const row = sheet.findIndex((cells) => cells.includes(name));
  const column = sheet[row]?.indexOf(name) ?? 0;
  if (row < 0) throw new Error(`На общей картинке нет рисунка ${name}`);
  const columns = Math.max(...sheet.map(({ length }) => length));
  const cut = map.clone();
  cut.repeat.set(1 / columns, 1 / sheet.length);
  cut.offset.set(column / columns, row / sheet.length);
  return cut;
}

/** Материал, который показывает один рисунок с общей картинки, при желании сквозь цветное стекло. */
export function showCell(
  source: MeshStandardMaterial,
  cell: SheetCell & { tint?: string },
): MeshStandardMaterial {
  const known = ready.get(source) ?? new Map<string, MeshStandardMaterial>();
  ready.set(source, known);
  const key = `${cell.name} ${cell.tint ?? ""}`;
  const made = known.get(key);
  if (made) return made;
  const material = source.clone();
  if (source.map) material.map = cutCell(source.map, cell);
  material.emissiveMap = material.map;
  if (cell.tint !== undefined) {
    material.color.set(cell.tint);
    material.emissive = new Color(0);
    material.roughness = roughnessBehindGlass;
  }
  known.set(key, material);
  return material;
}
