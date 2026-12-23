import { expect, test } from "vitest";
import { isNodeTooOld } from "../../../bin/node-version.js";

// Scenario: app/run-from-github / Старая версия Node.js
test.each([
  ["25.9.0", true],
  ["26.0.0", false],
])("Старая версия Node.js: %s", (version, isOld) => {
  expect(isNodeTooOld(version)).toBe(isOld);
});
