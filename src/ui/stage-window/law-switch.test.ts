import { expect, test } from "vitest";
import type { TaskLaws } from "../../observation/task-law-contract.ts";
import { describeLawSwitch } from "./law-switch.ts";

const current = "a".repeat(40);
const previous = "b".repeat(40);
const oldest = "c".repeat(40);
const forNewTasks = { commit: current, committedAt: "2026-01-15T10:00:00Z" };
const bakery = { home: "/home/anna/.gnomish", project: "bakery", instanceName: "default" };

const task = (taskNumber: string) => ({ taskId: `github:anna/bakery#${taskNumber}`, taskNumber });
const goesBy = (taskNumber: string, commit: string) => ({
  taskId: task(taskNumber).taskId,
  law: { state: "known" as const, commit },
});
const dated = (commit: string, committedAt: string | null = "2026-01-10T10:00:00Z") => ({
  commit,
  committedAt,
});

type Told = Pick<TaskLaws[number], "tasks" | "commits">;
const describe = (numbers: string[], told: Told | undefined, waiting: string[] = []) =>
  describeLawSwitch({
    inProgress: numbers.map(task),
    waiting: waiting.map(task),
    laws: told && { factory: bakery, ...told },
    forNewTasks,
  });

// Scenario: ui/stage-window / Две задачи идут по прежнему закону
test("Номера задач 9, 10 и 100 на одном коммите стоят по возрастанию числа", () => {
  const told = {
    tasks: [goesBy("100", previous), goesBy("9", previous), goesBy("10", previous)],
    commits: [dated(previous)],
  };
  expect(describe(["100", "9", "10"], told).others).toEqual([
    {
      commit: previous,
      committedAt: "2026-01-10T10:00:00Z",
      taskNumbers: ["9", "10", "100"],
      waitingNumbers: [],
    },
  ]);
});

// Scenario: ui/stage-window / Две задачи идут по прежнему закону
test("Коммит закона задачи равен коммиту конвейера: задача названа в первой строке", () => {
  const told = { tasks: [goesBy("172", current)], commits: [dated(current)] };
  expect(describe(["172"], told)).toEqual({
    forNewTasks: { ...forNewTasks, taskNumbers: ["172"], waitingNumbers: [] },
    others: [],
    isReading: false,
    unknown: [],
    waiting: [],
    cardTaskCommit: undefined,
  });
});

// Scenario: ui/stage-window / Три разных закона
test("Строки других коммитов идут в том порядке, в каком их назвало приложение", () => {
  const told = {
    tasks: [goesBy("170", oldest), goesBy("171", previous)],
    commits: [dated(previous), dated(oldest)],
  };
  expect(describe(["170", "171"], told).others.map(({ taskNumbers }) => taskNumbers)).toEqual([
    ["171"],
    ["170"],
  ]);
});

// Scenario: ui/stage-window / Три разных закона
test("Коммит без даты стоит в своей строке без даты", () => {
  const told = { tasks: [goesBy("170", oldest)], commits: [dated(oldest, null)] };
  expect(describe(["170"], told).others).toEqual([
    { commit: oldest, committedAt: null, taskNumbers: ["170"], waitingNumbers: [] },
  ]);
});

// Scenario: ui/stage-window / Git отвечает медленно на чтение коммитов закона
test.each([
  ["приложение ещё ничего не сказало", undefined, true],
  ["о задаче ещё нет слов", { tasks: [], commits: [] }, true],
  [
    "закон задачи известен",
    { tasks: [goesBy("170", previous)], commits: [dated(previous)] },
    false,
  ],
])("Законы узнаются: %s", (_name, told, isReading) => {
  expect(describe(["170"], told).isReading).toBe(isReading);
});

// Scenario: ui/stage-window / Задач в работе нет
test("Задач в работе нет: узнавать нечего, даже пока приложение молчит", () => {
  expect(describe([], undefined).isReading).toBe(false);
});

// Scenario: ui/stage-window / Задача выбранной строки ушла из работы
test("Закон задачи, которую цех уже не ведёт, в строки не попадает", () => {
  const told = { tasks: [goesBy("170", previous)], commits: [dated(previous)] };
  expect(describe([], told).others).toEqual([]);
});

// Scenario: ui/stage-window / Закон задачи узнать не удалось
test("У одной задачи закон неизвестен, у другой прежний: строка есть, неизвестная названа отдельно", () => {
  const told = {
    tasks: [
      {
        taskId: task("170").taskId,
        law: { state: "unknown" as const, reason: "baseIsTag" as const },
      },
      goesBy("171", previous),
    ],
    commits: [dated(previous)],
  };
  const described = describe(["170", "171"], told);
  expect(described.others.map(({ taskNumbers }) => taskNumbers)).toEqual([["171"]]);
  expect(described.unknown).toEqual([{ taskNumber: "170", reason: "baseIsTag" }]);
});

// Scenario: ui/stage-window / Своя ждущая задача
test("Своих ждущих задач три: номера идут по возрастанию", () => {
  expect(describe([], undefined, ["156", "9", "155"]).waiting).toEqual(["9", "155", "156"]);
});

const describeFromCard = (cardNumber: string, inProgress: string[], told: Told | undefined) =>
  describeLawSwitch({
    inProgress: inProgress.map(task),
    waiting: [],
    laws: told && { factory: bakery, ...told },
    forNewTasks,
    fromCard: task(cardNumber),
  });

// Scenario: ui/stage-window / Окно открыто на законе ждущей задачи
test("Окно из карточки ждущей задачи: её коммит стоит своей строкой, и окно на него нацелено", () => {
  const told = { tasks: [goesBy("155", previous)], commits: [dated(previous)] };
  const described = describeFromCard("155", [], told);
  expect(described.others).toEqual([
    {
      commit: previous,
      committedAt: "2026-01-10T10:00:00Z",
      taskNumbers: [],
      waitingNumbers: ["155"],
    },
  ]);
  expect(described.cardTaskCommit).toBe(previous);
});

// Scenario: ui/stage-window / Окно открыто на законе ждущей задачи
test("Коммит ждущей задачи равен коммиту конвейера: она названа в первой строке, других строк нет", () => {
  const told = { tasks: [goesBy("155", current)], commits: [dated(current)] };
  const described = describeFromCard("155", [], told);
  expect(described.forNewTasks.waitingNumbers).toEqual(["155"]);
  expect(described.others).toEqual([]);
});

// Scenario: ui/stage-window / Окно открыто на законе ждущей задачи
test("По коммиту ждущей задачи идёт задача в работе: обе названы в одной строке", () => {
  const told = {
    tasks: [goesBy("170", previous), goesBy("155", previous)],
    commits: [dated(previous)],
  };
  expect(describeFromCard("155", ["170"], told).others).toEqual([
    {
      commit: previous,
      committedAt: "2026-01-10T10:00:00Z",
      taskNumbers: ["170"],
      waitingNumbers: ["155"],
    },
  ]);
});

// Scenario: ui/stage-window / Окно открыто на законе задачи в работе
test("Окно из карточки задачи в работе: она названа среди задач в работе, а не среди ждущих", () => {
  const told = { tasks: [goesBy("170", previous)], commits: [dated(previous)] };
  const described = describeFromCard("170", ["170"], told);
  expect(described.others).toEqual([
    {
      commit: previous,
      committedAt: "2026-01-10T10:00:00Z",
      taskNumbers: ["170"],
      waitingNumbers: [],
    },
  ]);
  expect(described.cardTaskCommit).toBe(previous);
});

// Scenario: ui/stage-window / Закон задачи из карточки неизвестен
test("Закон ждущей задачи из карточки неизвестен: она названа с причиной, а окно никуда не нацелено", () => {
  const told = {
    tasks: [
      {
        taskId: task("155").taskId,
        law: { state: "unknown" as const, reason: "baseNotNamed" as const },
      },
    ],
    commits: [],
  };
  const described = describeFromCard("155", [], told);
  expect(described.unknown).toEqual([{ taskNumber: "155", reason: "baseNotNamed" }]);
  expect(described.cardTaskCommit).toBeUndefined();
  expect(described.others).toEqual([]);
});

// Scenario: ui/stage-window / Окно открыто на законе ждущей задачи
test("О ждущей задаче из карточки приложение ещё не сказало: законы узнаются", () => {
  expect(describeFromCard("155", [], { tasks: [], commits: [] }).isReading).toBe(true);
});
