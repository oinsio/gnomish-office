import { writeFileSync } from "node:fs";
import { expect, onTestFinished, test } from "vitest";
import { readEvents } from "../../tests/fixtures/event-reader.ts";
import { createGitClone } from "../../tests/fixtures/git-clone.ts";
import { createComputer, findFreePort, startOffice } from "../../tests/fixtures/office-process.ts";

/** Приложение с фабрикой `bakery`, в коммите закона которой лежит `notes.md`. */
async function openOffice() {
  const computer = createComputer([".gnomish/projects/bakery/serve/default/"]);
  onTestFinished(computer.remove);
  const project = computer.at(".gnomish/projects/bakery/project.yaml");
  writeFileSync(project, `clones:\n  '0': '${computer.at("code/bakery")}'\n`);
  const clone = createGitClone(computer.at("code/bakery"));
  clone.commitTo("main", new Map([["notes.md", "Заметки"]]));
  const office = await startOffice(computer, await findFreePort());
  onTestFinished(office.close);
  const events = await readEvents(office.address);
  onTestFinished(events.stop);
  await expect.poll(() => events.details()?.factories.length).toBe(1);
  const wish = {
    factory: { home: computer.at(".gnomish"), project: "bakery", instanceName: "default" },
    commit: clone.commitOf("main"),
    path: "notes.md",
  };
  return {
    ask: (changed: Partial<typeof wish> = {}, origin = office.address) =>
      fetch(`${office.address}/api/law-file`, {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ ...wish, ...changed }),
      }),
  };
}

// Scenario: observation/law-reading / Запрос файла вне клона
test("Своя страница получает файл закона, а чужой сайт получает отказ", async () => {
  const { ask } = await openOffice();
  expect(await (await ask()).json()).toEqual({
    isLaw: false,
    text: { state: "known", text: "Заметки", paths: [] },
  });
  const refused = await ask({}, "https://example.com");
  expect(refused.status).toBe(403);
  expect(await refused.text()).not.toContain("Заметки");
});

// Scenario: observation/law-reading / Запрос файла вне клона
test("Вместо коммита названа ветка: приложение отказывает", async () => {
  const { ask } = await openOffice();
  expect((await ask({ commit: "main" })).status).toBe(400);
});
