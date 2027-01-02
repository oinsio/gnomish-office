import { Color, type MeshStandardMaterial, type Texture } from "three";
import type { SheetCell, TintedCell } from "../../catalog/picture-sheet.ts";
import { findOrMake, type MadeMaterials } from "./made-materials.ts";

/** Глаз за стеклом лежит в тени оправы, а блестит вместо него стекло. */
const roughnessBehindGlass = 0.7;

const shownCells: MadeMaterials<MeshStandardMaterial> = new WeakMap();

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
export function showCell(source: MeshStandardMaterial, cell: TintedCell): MeshStandardMaterial {
  return findOrMake(shownCells, source, `${cell.name} ${cell.tint ?? ""}`, () => {
    const material = source.clone();
    if (source.map) material.map = cutCell(source.map, cell);
    material.emissiveMap = material.map;
    if (cell.tint !== undefined) {
      material.color.set(cell.tint);
      material.emissive = new Color(0);
      material.roughness = roughnessBehindGlass;
    }
    return material;
  });
}
