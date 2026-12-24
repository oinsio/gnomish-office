import { expect, test } from "vitest";
import { isNodeTooOld, requiredNodeVersion } from "../../../bin/node-version.js";
import packageDescription from "../../../package.json";

// Scenario: app/run-from-github / Старая версия Node.js
test.each([
  ["25.9.0", true],
  ["26.0.0", false],
])("Старая версия Node.js: %s", (version, isOld) => {
  expect(isNodeTooOld(version)).toBe(isOld);
});

test("Программа и пакет требуют одну и ту же версию Node.js", () => {
  expect(packageDescription.engines.node).toBe(`>=${requiredNodeVersion}`);
});
