import { expect, test } from "vitest";
import { isCheckInterval } from "./check-interval.ts";

// Scenario: observation/pipeline-reading / Негодный промежуток сверки
test.each([
  [10, true],
  [60, true],
  [3600, true],
  [9, false],
  [3601, false],
  [0, false],
  [-60, false],
  [1.5, false],
  [Number.MAX_SAFE_INTEGER, false],
  ["60", false],
  [" 60 ", false],
  ["1e2", false],
  ["60s", false],
  ["", false],
  [null, false],
])("Промежуток сверки %j", (seconds, isFit) => {
  expect(isCheckInterval(seconds)).toBe(isFit);
});
