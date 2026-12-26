import { expect, test } from "vitest";
import { byTaskNumber } from "./task-order.ts";

// Scenario: scene/task-cubes / Список задач без сцены
test("Числа идут как числа, а номер не из цифр идёт после чисел", () => {
  const numbers = ["PROJ-7", "10", "2-X", "9", "141"];
  const ordered = numbers.map((taskNumber) => ({ taskNumber })).sort(byTaskNumber);
  expect(ordered.map(({ taskNumber }) => taskNumber)).toEqual(["9", "10", "141", "2-X", "PROJ-7"]);
});
