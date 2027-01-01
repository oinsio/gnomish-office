import { expect } from "@playwright/test";
import { Then, When } from "../scenario-test.ts";

When("агент запускает проверки перед коммитом", ({ commitChecks, lastCheck }) => {
  Object.assign(lastCheck, commitChecks.run());
});

Then("проверки не проходят", ({ lastCheck }) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(1);
});

Then("проверки проходят", ({ lastCheck }) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(0);
});

Then("проверки сообщают {message}", ({ lastCheck }, message: string) => {
  expect(lastCheck.output.split("\n")).toContain(message);
});

Then("сверка описи в проверках проходит", ({ lastCheck }) => {
  expect(lastCheck.output).toMatch(/^✓ Опись моделей, /m);
});
