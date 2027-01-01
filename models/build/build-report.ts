const bytesInMegabyte = 1e6;
const trianglesInThousand = 1000;
const millisecondsInSecond = 1000;

const megabytes = new Intl.NumberFormat("ru", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const seconds = new Intl.NumberFormat("ru", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export type BuiltSize = { bytes: number; triangles: number; milliseconds: number };

/** Строка о собранной модели. */
// Requirement: models/model-build / Строка о собранной модели
export function describeBuilt(model: string, title: string, size: BuiltSize): string {
  const weight = megabytes.format(size.bytes / bytesInMegabyte);
  const thousands = Math.round(size.triangles / trianglesInThousand);
  const time = seconds.format(size.milliseconds / millisecondsInSecond);
  return `${model} «${title}»: ${weight} МБ, ${thousands} тыс. треугольников, ${time} с`;
}
