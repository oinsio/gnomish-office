import { expect, test } from "vitest";
import { roleOf } from "./selection-rules.ts";

// Scenario: tooling/check-layers / Влияние файла неизвестно
test.each([
  ["src/docs/guide.ts", "code"],
  ["src/prototypes/hall.ts", "code"],
  ["src/ui/locales.ts", "code"],
  ["src/scene/src/ui/locales/en.ts", "code"],
  ["README.md.orig", "unknown"],
  ["tests/acceptance/steps/bell.tsx", "unknown"],
  ["tests/old/tests/acceptance/steps/bell.ts", "unknown"],
  ["notes/openspec/changes/archive/plan.txt", "unknown"],
])("Файл %s только похож на файл с особым правилом", (path, expected) => {
  expect(roleOf(path)).toBe(expected);
});
