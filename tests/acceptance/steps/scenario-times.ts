import { expect } from "@playwright/test";
import { Given, Then } from "../scenario-test.ts";

/** Так программа начинает строку о долгом сценарии. */
const longScenario = "Долгий сценарий: ";

/** Долгие сценарии с их временем в том порядке, в каком их назвала программа. */
const namedLongest = (output: string) =>
  output
    .split("\n")
    .filter((line) => line.startsWith(longScenario))
    .map((line) => line.slice(longScenario.length));

Given(
  "сценарий {text} возможности {value} работает {int} секунд",
  ({ checkedProject }, scenario: string, capability: string, seconds: number) => {
    checkedProject.capabilities.addLongScenario(capability, scenario, seconds);
  },
);

Given("остальные сценарии работают {int} секунд", ({ checkedProject }, seconds: number) => {
  checkedProject.capabilities.setOtherSeconds(seconds);
});

Given("тесты в браузере вместе работают {int} минут", ({ checkedProject }, minutes: number) => {
  const { allScenarios, setOtherSeconds } = checkedProject.capabilities;
  setOtherSeconds((minutes * 60) / allScenarios().length);
});

Then("программа не предупреждает о пределе времени", ({ lastCheck }) => {
  expect(lastCheck.output).toContain("Тесты в браузере вместе работали");
  expect(lastCheck.output).not.toContain("а предел");
});

Then("программа называет {int} самых долгих сценариев", ({ lastCheck }, count: number) => {
  expect(namedLongest(lastCheck.output)).toHaveLength(count);
});

Then("первым назван {text}", ({ lastCheck }, scenario: string) => {
  expect(namedLongest(lastCheck.output)[0]).toBe(scenario);
});

Then("вторым назван {text}", ({ lastCheck }, scenario: string) => {
  expect(namedLongest(lastCheck.output)[1]).toBe(scenario);
});
