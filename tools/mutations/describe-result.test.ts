import { expect, test } from "vitest";
import { describeResult } from "./describe-result.ts";

test.each([
  [
    "все мутации замечены",
    { totalValid: 29, totalUndetected: 0 },
    "Мутаций проверено: 29. Все замечены.",
  ],
  [
    "часть мутаций никто не заметил",
    { totalValid: 29, totalUndetected: 3 },
    "Мутаций проверено: 29. Не замечено: 3, они перечислены выше.",
  ],
  [
    "менять нечего",
    { totalValid: 0, totalUndetected: 0 },
    "Мутаций проверено: 0. В названных файлах менять нечего.",
  ],
])("Итог мутационного тестирования: %s", (_case, counts, expected) => {
  expect(describeResult(counts)).toBe(expected);
});
