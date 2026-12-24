import { existsSync, rmSync } from "node:fs";
import { expect } from "@playwright/test";
import type { Factory } from "../../../src/observation/contract.ts";
import type { Application } from "../application.ts";
import { annaHome } from "../human-computer.ts";
import { Given, Then, When } from "../scenario-test.ts";

type Found = Awaited<ReturnType<Application["readFound"]>>;

/** Ждёт, пока список, который прислало приложение, пройдёт проверку. */
async function expectFound(
  application: Application,
  read: (found: Found) => unknown,
  expected: unknown,
) {
  const found = await application.readFound();
  await expect.poll(() => read(found)).toEqual(expected);
}

const isNeverStarted = (found: Found, project: string) =>
  found.last()?.neverStartedProjects.some((known) => known.project === project);

const countOf = (found: Found, sought: Factory) =>
  found
    .last()
    ?.factories.filter(
      ({ home, project, instanceName }) =>
        home === sought.home && project === sought.project && instanceName === sought.instanceName,
    ).length;

/** Находит фабрику в списке и запоминает её, чтобы потом проверить, что других фабрик нет. */
async function expectFactory(
  application: Application,
  namedFactories: Set<string>,
  { home, project, instanceName }: Factory,
) {
  const sought = { home: application.real(home), project, instanceName };
  await expectFound(application, (found) => countOf(found, sought), 1);
  namedFactories.add(`${home} ${project} ${instanceName}`);
}

Given("в папке фабрик есть папка {value}", ({ computer }, path: string) => {
  computer.addPath(annaHome, `${path}/`);
});

Given("в папке фабрик есть файл {value}", ({ computer }, path: string) => {
  computer.addPath(annaHome, path);
});

Given("в папке фабрик нет папки {value}", ({ computer }, path: string) => {
  expect(existsSync(computer.real(`${annaHome}/${path}`))).toBe(false);
});

Given(
  "проект {value} назван незапускавшимся",
  async ({ application, computer }, project: string) => {
    computer.addPath(annaHome, `projects/${project}/project.yaml`);
    await expectFound(application, (found) => isNeverStarted(found, project), true);
  },
);

When("в папке фабрик появляется папка {value}", ({ computer }, path: string) => {
  computer.addPath(annaHome, `${path}/`);
});

When("из папки фабрик удаляют папку {value}", ({ computer }, path: string) => {
  rmSync(computer.real(`${annaHome}/${path}`), { recursive: true });
});

Then(
  "найдена фабрика {value} проекта {value}",
  async ({ application, namedFactories }, instanceName: string, project: string) => {
    await expectFactory(application, namedFactories, { home: annaHome, project, instanceName });
  },
);

Then(
  "найдена фабрика {value} проекта {value} из папки {value}",
  async ({ application, namedFactories }, instanceName: string, project: string, home: string) => {
    await expectFactory(application, namedFactories, { home, project, instanceName });
  },
);

Then("других фабрик не найдено", async ({ application, namedFactories }) => {
  await expectFound(application, (found) => found.last()?.factories.length, namedFactories.size);
});

Then("фабрика проекта {value} не найдена", async ({ application }, project: string) => {
  await expectFound(application, (found) => found.projects()?.includes(project), false);
});

Then("проект {value} назван незапускавшимся", async ({ application }, project: string) => {
  await expectFound(application, (found) => isNeverStarted(found, project), true);
});

Then(
  "проект {value} больше не назван незапускавшимся",
  async ({ application }, project: string) => {
    await expectFound(application, (found) => isNeverStarted(found, project), false);
  },
);

Then(
  "состав, содержимое и время изменения файлов и папок в папке фабрик прежние",
  ({ computer }) => {
    expect(computer.isUntouched(annaHome)).toBe(true);
  },
);
