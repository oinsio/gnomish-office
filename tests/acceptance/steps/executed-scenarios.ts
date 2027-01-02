import { expect } from "@playwright/test";
import type { ProjectScenario } from "../../fixtures/checked-capabilities.ts";
import type { CheckedProject } from "../../fixtures/checked-project.ts";
import { Then } from "../scenario-test.ts";

const scenariosOf = (project: CheckedProject, capability: string) =>
  project.capabilities.allScenarios().filter((each) => each.capability === capability);

/** Первые сценарии возможностей. Пробный проект описывает их в том же порядке. */
function firstOfEach(project: CheckedProject): ProjectScenario[] {
  const all = project.capabilities.allScenarios();
  return [...Map.groupBy(all, ({ capability }) => capability).values()].flatMap(
    ([first]) => first ?? [],
  );
}

const namesOf = (scenarios: ProjectScenario[]) =>
  scenarios.map(({ capability, scenario }) => `${capability} / ${scenario}`).sort();

Then("выполнены сценарии возможности {value}", ({ checkedProject }, capability: string) => {
  const expected = scenariosOf(checkedProject, capability);
  expect(expected).not.toHaveLength(0);
  expect(checkedProject.checks.executedScenarios()).toEqual(expect.arrayContaining(expected));
});

Then("сценарии возможности {value} не выполнены", ({ checkedProject }, capability: string) => {
  expect(scenariosOf(checkedProject, capability)).not.toHaveLength(0);
  const executed = checkedProject.checks.executedScenarios().map((each) => each.capability);
  expect(executed).not.toContain(capability);
});

Then("выполнены все сценарии", ({ checkedProject }) => {
  const byName = (a: { capability: string }, b: { capability: string }) =>
    a.capability.localeCompare(b.capability);
  expect(checkedProject.checks.executedScenarios().sort(byName)).toEqual(
    checkedProject.capabilities.allScenarios().sort(byName),
  );
});

Then("ни один сценарий не выполнен", ({ checkedProject }) => {
  expect(checkedProject.checks.executedScenarios()).toEqual([]);
});

Then("выполнен первый сценарий каждой возможности", ({ checkedProject }) => {
  const expected = firstOfEach(checkedProject);
  expect(expected).not.toHaveLength(0);
  expect(checkedProject.checks.executedScenarios()).toEqual(expect.arrayContaining(expected));
});

Then("остальные сценарии не выполнены", ({ checkedProject }) => {
  const first = firstOfEach(checkedProject);
  expect(checkedProject.capabilities.allScenarios().length).toBeGreaterThan(first.length);
  expect(namesOf(checkedProject.checks.executedScenarios())).toEqual(namesOf(first));
});

Then(
  "из возможности {value} выполнен только первый сценарий",
  ({ checkedProject }, capability: string) => {
    const [first, ...others] = scenariosOf(checkedProject, capability);
    expect(others).not.toHaveLength(0);
    const executed = checkedProject.checks.executedScenarios();
    expect(executed.filter((each) => each.capability === capability)).toEqual([first]);
  },
);

Then(
  "выполнен только сценарий {text} возможности {value}",
  ({ checkedProject }, scenario: string, capability: string) => {
    expect(checkedProject.checks.executedScenarios()).toEqual([{ capability, scenario }]);
  },
);

Then("выполнены только сценарии {texts}", ({ checkedProject }, scenarios: string[]) => {
  const executed = checkedProject.checks.executedScenarios().map(({ scenario }) => scenario);
  expect(executed.sort()).toEqual(scenarios.toSorted());
});
