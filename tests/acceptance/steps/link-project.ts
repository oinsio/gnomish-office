import { expect } from "@playwright/test";
import { changeFile, readySpec } from "../linked-project.ts";
import { Given } from "../scenario-test.ts";
import { addTestedException } from "./link-comments.ts";
import { fillScenarios } from "./link-scenarios.ts";

const launch = { folder: "openspec/", spec: readySpec("app/launch") };

Given(
  "в проекте {int} изменение, {int} сценариев и {int} исключения",
  ({ linkedProject }, changes: number, scenarios: number, exceptions: number) => {
    const proposals = [...linkedProject.files.keys()].filter((path) =>
      /^openspec\/changes\/[^/]+\/proposal\.md$/.test(path),
    );
    expect(proposals).toHaveLength(changes);
    const excepted = fillScenarios(linkedProject, launch, scenarios).slice(0, exceptions);
    expect(excepted).toHaveLength(exceptions);
    for (const name of excepted) addTestedException(linkedProject, name);
  },
);

Given(
  "в проекте {int} сценариев и {int} тестов",
  ({ linkedProject }, scenarios: number, tests: number) => {
    fillScenarios(linkedProject, launch, scenarios);
    const comment = "// Scenario: app/launch / Обычный запуск\n";
    const code = Array.from(
      { length: tests },
      (_, index) => `${comment}test("Запуск ${index}", () => {});\n`,
    );
    linkedProject.files.set("src/launch.test.ts", code.join("\n"));
  },
);

Given("предложение изменения {value} запрещено читать", ({ linkedProject }, change: string) => {
  linkedProject.forbidReading(changeFile(change, "proposal.md"));
});

Given("в проекте нет папки {value}", ({ linkedProject }, folder: string) => {
  for (const path of linkedProject.files.keys()) {
    if (path.startsWith(`${folder}/`)) linkedProject.files.delete(path);
  }
});
