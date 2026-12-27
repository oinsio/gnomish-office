import fc from "fast-check";
import { expect, test } from "vitest";
import { countCheckersStaff } from "./staff.ts";

// Scenario: workshop/staff / Штат проверяющих по пределу
test.each([
  [1, 1, 1],
  [7, 1, 1],
  [8, 2, 1],
  [15, 3, 1],
  [16, 3, 2],
  [30, 5, 2],
  [31, 5, 3],
  [35, 5, 3],
  [100, 5, 3],
])("Предел %i: котят и судей по %i, арбитров %i", (workLimit, checkers, arbiters) => {
  expect(countCheckersStaff(workLimit)).toEqual({
    kitten: checkers,
    judge: checkers,
    arbiter: arbiters,
  });
});

// Scenario: workshop/staff / Штат проверяющих по пределу
test("Любой предел: штат в границах и не убывает с ростом предела", () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 100 }), (workLimit) => {
      const { kitten, judge, arbiter } = countCheckersStaff(workLimit);
      const next = countCheckersStaff(workLimit + 1);
      expect([kitten >= 1, kitten <= 5, judge === kitten]).toEqual([true, true, true]);
      expect([arbiter >= 1, arbiter <= 3]).toEqual([true, true]);
      expect([next.kitten >= kitten, next.arbiter >= arbiter]).toEqual([true, true]);
    }),
  );
});
