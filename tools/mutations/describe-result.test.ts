import { expect, test } from "vitest";
import { describeResult } from "./describe-result.ts";

test.each([
  [
    "все порчи замечены",
    { totalValid: 29, totalUndetected: 0 },
    "Порч проверено: 29. Все замечены.",
  ],
  [
    "часть порч никто не заметил",
    { totalValid: 29, totalUndetected: 3 },
    "Порч проверено: 29. Не замечено: 3, они перечислены выше.",
  ],
  [
    "портить нечего",
    { totalValid: 0, totalUndetected: 0 },
    "Порч проверено: 0. В названных файлах портить нечего.",
  ],
])("Итог проверки порчей: %s", (_case, counts, expected) => {
  expect(describeResult(counts)).toBe(expected);
});
