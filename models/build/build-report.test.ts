import { expect, test } from "vitest";
import { describeBuilt } from "./build-report.ts";

test("строка называет модель, вес, треугольники и время", () => {
  const size = { bytes: 2_024_000, triangles: 41_600, milliseconds: 12_340 };
  expect(describeBuilt("boy", "Зелёный гном", size)).toBe(
    "boy «Зелёный гном»: 2,02 МБ, 42 тыс. треугольников, 12,3 с",
  );
});

// Scenario: models/model-build / Строка о модели
test("Строка о модели: в модели меньше тысячи треугольников", () => {
  const size = { bytes: 4_000, triangles: 499, milliseconds: 40 };
  expect(describeBuilt("twig", "Веточка", size)).toBe(
    "twig «Веточка»: 0,00 МБ, 0 тыс. треугольников, 0,0 с",
  );
});
