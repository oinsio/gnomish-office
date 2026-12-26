import { expect } from "@playwright/test";
import type { Application } from "../application.ts";
import type { FactoryFiles } from "../factory-files.ts";
import { Given, When } from "../scenario-test.ts";

type NamedTask = { id: string; title: string };

const task = (id: string, title: string, parkReason: string) => ({ id, title, parkReason });
const manyTasks = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    task(`github:anna/shop#${200 + index}`, `Задача ${200 + index}`, "checkpoint"),
  );

const setAwaitingCount = (files: FactoryFiles, name: string, count: number) =>
  files.updateTracker(name, (known) => {
    known.awaiting = manyTasks(count);
  });

Given("исполняемый файл фабрики {value} на месте", ({ factoryFiles }, name: string) => {
  factoryFiles.usual(name);
});

const addTask = (files: FactoryFiles, name: string, added: ReturnType<typeof task>) =>
  files.updateTracker(name, ({ awaiting }) => {
    awaiting.push(added);
  });

Given(
  "в трекере проекта {value} ждёт человека задача {task} с причиной {value}",
  ({ factoryFiles }, name: string, { id, title }: NamedTask, reason: string) =>
    addTask(factoryFiles, name, task(id, title, reason)),
);

Given(
  "в трекере проекта {value} ждут человека с причиной {value} задачи {values}",
  ({ factoryFiles }, name: string, reason: string, ids: string[]) => {
    for (const id of ids) addTask(factoryFiles, name, task(id, `Задача ${id}`, reason));
  },
);

When(
  "в трекере проекта {value} начинает ждать человека задача {task} с причиной {value}",
  ({ factoryFiles }, name: string, { id, title }: NamedTask, reason: string) =>
    addTask(factoryFiles, name, task(id, title, reason)),
);

When(
  "в трекере проекта {value} задача {value} перестаёт ждать человека",
  ({ factoryFiles }, name: string, id: string) =>
    factoryFiles.updateTracker(name, (known) => {
      known.awaiting = known.awaiting.filter((waiting) => waiting.id !== id);
    }),
);

Given("в трекере проекта {value} нет задач в ожидании", ({ factoryFiles }, name: string) =>
  setAwaitingCount(factoryFiles, name, 0),
);

Given(
  /^в трекере проекта `(.+)` ждёт человека (\d+) задач[аи]?$/,
  ({ factoryFiles }, name: string, count: string) =>
    setAwaitingCount(factoryFiles, name, Number(count)),
);

Given(
  "в трекере проекта {value} в работе задача {value}",
  ({ factoryFiles }, name: string, id: string) =>
    factoryFiles.updateTracker(name, ({ working }) => {
      working.push(id);
    }),
);

Given(
  "в трекере проекта {value} в очереди задача {value}",
  ({ factoryFiles }, name: string, id: string) =>
    factoryFiles.updateTracker(name, ({ ready }) => {
      ready.push(id);
    }),
);

Given(
  "исполняемый файл фабрики {value} отвечает через {seconds}",
  ({ factoryFiles }, name: string, delayMs: number) => {
    factoryFiles.usual(name).answerAfter(delayMs / 1000);
  },
);

Given("исполняемый файл фабрики {value} не отвечает", ({ factoryFiles }, name: string) => {
  factoryFiles.usual(name).beSilent();
});

const failWith = (files: FactoryFiles, name: string, message: string) =>
  files.usual(name).failWith(message);

Given(
  "исполняемый файл фабрики {value} завершается с ошибкой {value}",
  ({ factoryFiles }, name: string, message: string) => failWith(factoryFiles, name, message),
);

When(
  "исполняемый файл фабрики {value} начинает завершаться с ошибкой {value}",
  ({ factoryFiles }, name: string, message: string) => failWith(factoryFiles, name, message),
);

/** Ждёт, пока приложение получит задачи этой фабрики. */
async function waitUntilTasksKnown(application: Application, project: string) {
  const { awaiting } = await application.readFound();
  const readState = () =>
    awaiting()?.find(({ factory }) => factory.project === project)?.knowledge.state;
  await expect.poll(readState).toBe("known");
}

When(
  "исполняемый файл фабрики {value} начинает отвечать ошибкой",
  async ({ application, factoryFiles }, name: string) => {
    // Если сломать его до первого ответа, приложение так и не узнает задач, и устаревать будет нечему.
    await waitUntilTasksKnown(application, name);
    failWith(factoryFiles, name, "трекер недоступен");
  },
);

Given(
  "исполняемый файл фабрики {value} отвечает в формате {value}",
  ({ factoryFiles }, name: string, version: string) => {
    factoryFiles.usual(name).answerWith(JSON.stringify({ version: Number(version) }));
  },
);

Given(
  "исполняемый файл фабрики {value} отвечает текстом {value}",
  ({ factoryFiles }, name: string, text: string) => {
    factoryFiles.usual(name).answerWith(text);
  },
);

When(
  /^исполняемый файл фабрики `(.+)` снова отвечает, что человека ждёт (\d+) задачи$/,
  ({ factoryFiles }, name: string, count: string) => {
    factoryFiles.usual(name).stopFailing();
    setAwaitingCount(factoryFiles, name, Number(count));
  },
);
