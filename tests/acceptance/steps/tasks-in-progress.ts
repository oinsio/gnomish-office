import { expect } from "@playwright/test";
import type { FactoryDetails } from "../../../src/observation/contract.ts";
import type { TaskInProgress } from "../../../src/workshop/task-in-progress.ts";
import { Given, Then, When, type WorkAtStage } from "../scenario-test.ts";
import type { Snapshots, TaskAtStage } from "../snapshots.ts";

const addTasks = (snapshots: Snapshots, name: string, added: TaskAtStage[]) =>
  snapshots.changeSlots(name, ({ tasks }) => {
    tasks.push(...added);
  });

const allAtStage = (taskIds: string[], stage: string): TaskAtStage[] =>
  taskIds.map((taskId) => ({ taskId, stage }));

Given(
  "фабрика {value} ведёт задачу {value} на этапе {value}",
  ({ snapshots }, name: string, taskId: string, stage: string) =>
    addTasks(snapshots, name, [{ taskId, stage }]),
);

Given(
  "фабрика {value} ведёт задачу {workAtStage} в попытке {value}",
  ({ snapshots }, name: string, work: WorkAtStage, attempt: string) =>
    addTasks(snapshots, name, [{ ...work, attempt: Number(attempt) }]),
);

Given(
  "фабрика {value} ведёт задачу {value} на этапе {value} без номера попытки",
  ({ snapshots }, name: string, taskId: string, stage: string) =>
    addTasks(snapshots, name, [{ taskId, stage, attempt: undefined }]),
);

Given(
  "фабрика {value} ведёт на этапе {value} задачи {values}",
  ({ snapshots }, name: string, stage: string, taskIds: string[]) =>
    addTasks(snapshots, name, allAtStage(taskIds, stage)),
);

Given(
  "фабрика {value} ведёт на этапе {value} задач: {value}",
  ({ snapshots }, name: string, stage: string, count: string) => {
    const taskIds = Array.from(
      { length: Number(count) },
      (_, index) => `github:x/y#${170 + index}`,
    );
    addTasks(snapshots, name, allAtStage(taskIds, stage));
  },
);

Given(
  "фабрика {value} ведёт задачу {value} без названия этапа",
  ({ snapshots }, name: string, taskId: string) => addTasks(snapshots, name, [{ taskId }]),
);

Given(
  "у фабрики {value} мест для задач: {value}",
  ({ snapshots }, name: string, capacity: string) =>
    snapshots.changeSlots(name, (slots) => {
      slots.capacity = Number(capacity);
    }),
);

Given("в снимке фабрики {value} число мест для задач не названо", ({ snapshots }, name: string) =>
  snapshots.changeSlots(name, (slots) => {
    slots.capacity = undefined;
  }),
);

Given("в снимке фабрики {value} нет раздела о задачах", ({ snapshots }, name: string) =>
  snapshots.changeSlots(name, (slots) => {
    slots.isWritten = false;
  }),
);

When(
  "фабрика {value} переводит задачу {value} на этап {value}",
  ({ snapshots }, name: string, taskId: string, stage: string) => {
    expect(snapshots.tasksOf(name)).toContain(taskId);
    snapshots.changeSlots(name, (slots) => {
      slots.tasks = slots.tasks.map((task) => (task.taskId === taskId ? { taskId, stage } : task));
    });
  },
);

When(
  "фабрика {value} перестаёт вести задачу {value}",
  ({ snapshots }, name: string, taskId: string) => {
    expect(snapshots.tasksOf(name)).toContain(taskId);
    snapshots.changeSlots(name, (slots) => {
      slots.tasks = slots.tasks.filter((task) => task.taskId !== taskId);
    });
  },
);

type NamedTask = Pick<TaskInProgress, "taskNumber" | "stage">;

const namedTasks = ({ tasksInProgress }: FactoryDetails["factories"][number]) =>
  tasksInProgress?.map(({ taskNumber, stage }) => ({ taskNumber, stage }));

Then(
  "у фабрики {value} в работе задача {numberAtStage}",
  ({ factoryFacts }, name: string, task: NamedTask) =>
    factoryFacts.expectFact(name, namedTasks, expect.arrayContaining([task])),
);

Then(
  "у фабрики {value} в работе задача {numberAtStage} в попытке {value}",
  ({ factoryFacts }, name: string, task: NamedTask, attempt: string) =>
    factoryFacts.expectFact(
      name,
      ({ tasksInProgress }) =>
        tasksInProgress?.map(({ work: _, taskId: _taskId, ...known }) => known),
      [{ ...task, attempt: Number(attempt) }],
    ),
);

Then(
  "не позже чем через {seconds} у фабрики {value} в работе задача {numberAtStage}",
  ({ factoryFacts }, timeout: number, name: string, task: NamedTask) =>
    factoryFacts.expectFact(name, namedTasks, [task], timeout),
);

Then("у фабрики {value} задач в работе {int}", ({ factoryFacts }, name: string, count: number) =>
  factoryFacts.expectFact(name, ({ tasksInProgress }) => tasksInProgress?.length, count),
);

Then("задачи в работе фабрики {value} неизвестны", ({ factoryFacts }, name: string) =>
  factoryFacts.expectFact(name, ({ tasksInProgress }) => tasksInProgress, null),
);

Then("у фабрики {value} мест для задач {int}", ({ factoryFacts }, name: string, count: number) =>
  factoryFacts.expectFact(name, ({ slotCount }) => slotCount, count),
);

Then("число мест для задач фабрики {value} неизвестно", ({ factoryFacts }, name: string) =>
  factoryFacts.expectFact(name, ({ slotCount }) => slotCount, null),
);
