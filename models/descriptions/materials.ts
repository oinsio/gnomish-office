import type { Material } from "../build/model-description.ts";

/** Ссылка материала на картинку по её номеру в файле. */
export const picture = (index: number) => ({ index });

/** Сколько картинок занимает одна общая картинка: цвет, рельеф и свойства поверхности. */
export const picturesInSheet = 3;

/** Материал кусков, раскрашенных на общей картинке. `first` называет номер её первой картинки. */
export const sheetMaterial = (name: string, first = 0): Material => ({
  name,
  pbrMetallicRoughness: {
    baseColorTexture: picture(first),
    metallicRoughnessTexture: picture(first + 2),
  },
  normalTexture: picture(first + 1),
  occlusionTexture: { index: first + 2, strength: 0.65 },
});

/** Насколько сильно поверхность бликует. */
export const shine = (specularFactor: number) => ({
  extensions: { KHR_materials_specular: { specularFactor } },
});
