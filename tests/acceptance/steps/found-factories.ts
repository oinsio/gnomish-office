import { existsSync, rmSync } from "node:fs";
import { expect } from "@playwright/test";
import type { Application } from "../application.ts";
import { annaHome } from "../human-computer.ts";
import { Given, Then, When } from "../scenario-test.ts";

/** Ждёт, пока список, который прислало приложение, пройдёт проверку. */
async function expectFound(
  application: Application,
  read: (list: Awaited<ReturnType<Application["readFound"]>>) => unknown,
  expected: unknown,
) {
  const found = await application.readFound();
  await expect.poll(() => read(found)).toEqual(expected);
}

const neverStarted = (application: Application, project: string, isNamed: boolean) =>
  expectFound(
    application,
    (found) => found.last()?.neverStartedProjects.some((known) => known.project === project),
    isNamed,
  );

const findFactory = (
  application: Application,
  project: string,
  instanceName: string,
  home: string,
) =>
  expectFound(
    application,
    (found) =>
      found
        .last()
        ?.factories.filter(
          (known) =>
            known.project === project &&
            known.instanceName === instanceName &&
            known.home === application.real(home),
        ).length,
    1,
  );

Given("в папке фабрик есть папка {value}", ({ computer }, path: string) => {
  computer.change(annaHome, `${path}/`);
});

Given("в папке фабрик есть файл {value}", ({ computer }, path: string) => {
  computer.change(annaHome, path);
});

Given("в папке фабрик нет папки {value}", ({ computer }, path: string) => {
  expect(existsSync(computer.real(`${annaHome}/${path}`))).toBe(false);
});

Given(
  "проект {value} назван незапускавшимся",
  async ({ application, computer }, project: string) => {
    computer.change(annaHome, `projects/${project}/project.yaml`);
    await neverStarted(application, project, true);
  },
);

When("в папке фабрик появляется папка {value}", ({ computer }, path: string) => {
  computer.change(annaHome, `${path}/`);
});

When("из папки фабрик удаляют папку {value}", ({ computer }, path: string) => {
  rmSync(computer.real(`${annaHome}/${path}`), { recursive: true });
});

Then(
  "найдена фабрика {value} проекта {value}",
  async ({ application, named }, instance: string, project: string) => {
    await findFactory(application, project, instance, annaHome);
    named.add(`${annaHome} ${project} ${instance}`);
  },
);

Then(
  "найдена фабрика {value} проекта {value} из папки {value}",
  async ({ application, named }, instance: string, project: string, home: string) => {
    await findFactory(application, project, instance, home);
    named.add(`${home} ${project} ${instance}`);
  },
);

Then("других фабрик не найдено", async ({ application, named }) => {
  await expectFound(application, (found) => found.last()?.factories.length, named.size);
});

Then("фабрика проекта {value} не найдена", async ({ application }, project: string) => {
  await expectFound(application, (found) => found.projects()?.includes(project), false);
});

Then("проект {value} назван незапускавшимся", async ({ application }, project: string) => {
  await neverStarted(application, project, true);
});

Then(
  "проект {value} больше не назван незапускавшимся",
  async ({ application }, project: string) => {
    await neverStarted(application, project, false);
  },
);

Then(
  "состав, содержимое и время изменения файлов и папок в папке фабрик прежние",
  ({ computer }) => {
    expect(computer.isUntouched(annaHome)).toBe(true);
  },
);
