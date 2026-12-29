import { expect } from "@playwright/test";
import type { FactoryDetails } from "../../../src/observation/contract.ts";
import type { FactoryFiles } from "../factory-files.ts";
import type { Handing, Ledgers } from "../ledgers.ts";
import { Given, Then, When, type WorkAtStage } from "../scenario-test.ts";
import type { Snapshots } from "../snapshots.ts";

type ShownHanding = { taskNumber: string; stage: string; stopReason: string };

Given(
  "в журнале фабрики {value} записано, что она передала человеку задачу {handing}",
  ({ ledgers }, name: string, handing: Handing) => ledgers.handOver(name, handing),
);

Given(
  "в файле журнала фабрики {value} за день {int} дней назад записано, что она передала человеку задачу {handing}",
  ({ ledgers }, name: string, days: number, handing: Handing) =>
    ledgers.handOver(name, handing, { at: ledgers.daysAgo(days) }),
);

Given(
  "в журнале фабрики {value} в формате {value} записано, что она передала человеку задачу {handing}",
  ({ ledgers }, name: string, version: string, handing: Handing) =>
    ledgers.handOver(name, handing, { version: Number(version) }),
);

Given(
  "позже в журнале фабрики {value} записано, что она доставила задачу {value}",
  ({ ledgers }, name: string, taskId: string) => ledgers.deliver(name, taskId),
);

Given("в журнале фабрики {value} есть строка с неверными данными", ({ ledgers }, name: string) =>
  ledgers.writeDamaged(name),
);

Given("у фабрики {value} нет журнала", ({ ledgers }, name: string) => ledgers.remove(name));

Given(
  "фабрика {value} передала человеку задачу {workAtStage} в {value}",
  ({ ledgers }, name: string, work: WorkAtStage, time: string) =>
    ledgers.handOver(name, { ...work, reason: "escalation" }, { at: new Date(time) }),
);

/** Сколько секунд список задач в ожидании остаётся прежним после передачи. */
const trackerDelaySeconds = 5;

type HandingSources = {
  factoryFiles: FactoryFiles;
  ledgers: Ledgers;
  snapshots: Snapshots;
};

/** Фабрика останавливает задачу, над которой работала. */
function handOverNow(
  { factoryFiles, ledgers, snapshots }: HandingSources,
  name: string,
  handing: Handing,
) {
  const { taskId, reason } = handing;
  expect(snapshots.tasksOf(name)).toContain(taskId);
  for (const executable of factoryFiles.project(name).executables.values()) {
    executable.answerAfter(trackerDelaySeconds);
  }
  factoryFiles.updateTracker(name, ({ awaiting }) => {
    awaiting.push({ id: taskId, title: `Задача ${taskId}`, parkReason: reason });
  });
  ledgers.handOver(name, handing, { at: new Date() });
  snapshots.changeSlots(name, (slots) => {
    slots.tasks = slots.tasks.filter((task) => task.taskId !== taskId);
  });
}

When(
  "фабрика {value} передаёт человеку задачу {handing}",
  ({ factoryFiles, ledgers, snapshots }, name: string, handing: Handing) =>
    handOverNow({ factoryFiles, ledgers, snapshots }, name, handing),
);

/** Причину сценарий не назвал, поэтому и фабрика её не записала. */
When(
  "фабрика {value} передаёт человеку задачу {workAtStage}",
  ({ factoryFiles, ledgers, snapshots }, name: string, work: WorkAtStage) =>
    handOverNow({ factoryFiles, ledgers, snapshots }, name, { ...work, reason: null }),
);

const handedTasksOf = ({ handedTasks }: FactoryDetails["factories"][number]) =>
  handedTasks.map(({ handedAt: _handedAt, taskId: _taskId, ...task }) => task);

Then(
  "фабрика {value} передала человеку задачу {handedTask}",
  ({ factoryFacts }, name: string, handed: ShownHanding) =>
    factoryFacts.expectFact(name, handedTasksOf, [handed]),
);

Then(
  "не позже чем через {seconds} фабрика {value} передала человеку задачу {handedTask}",
  ({ factoryFacts }, timeout: number, name: string, handed: ShownHanding) =>
    factoryFacts.expectFact(name, handedTasksOf, [handed], timeout),
);

Then("фабрика {value} не передавала человеку задач", ({ factoryFacts }, name: string) =>
  factoryFacts.expectFact(name, handedTasksOf, []),
);

Then(
  "фабрика {value} не передавала человеку задачу {value}",
  ({ factoryFacts }, name: string, taskNumber: string) =>
    factoryFacts.expectFact(
      name,
      ({ handedTasks }) => handedTasks.filter((task) => task.taskNumber === taskNumber),
      [],
    ),
);
