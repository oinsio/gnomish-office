import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { testClock } from "../../../tests/fixtures/test-clock.ts";
import { Temporal } from "../../shared/clock.ts";
import type { DocumentsTrouble } from "../documents-contract.ts";
import type { TaskTip } from "../task-documents/documents-source.ts";
import type { TaskLaw, TaskLaws } from "../task-law-contract.ts";
import type { TaskLawSource } from "./task-law-source.ts";
import { createTaskLawsWatch } from "./task-laws-watch.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-01-15T12:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);
const [bakery, weather] = [factory("bakery"), factory("weather")];
const fromCard = (about: typeof bakery, taskId: string) => ({ factory: about, taskId });
const fromStation = (about: typeof bakery) => ({ factory: about, taskId: null });
const lawA = "a".repeat(40);
const lawB = "b".repeat(40);
const known = (commit: string): TaskLaw => ({ state: "known", commit });
const unread: TaskLaw = { state: "unknown", reason: "documentsUnread" };
const working = (
  about: typeof bakery,
  taskIds: string[] | null,
  clone: string | null = "/code",
) => ({
  factory: about,
  executable: { clone },
  tasksInProgress: taskIds?.map((taskId) => ({ taskId })) ?? null,
});

/** Чтение законов, которым управляет тест: у каждой задачи коммит ветки и закон по нему. */
function createSource() {
  const tips = new Map<string, string | DocumentsTrouble>();
  const laws = new Map<string, { law: TaskLaw; isSettled: boolean }>();
  const calls: string[] = [];
  /** Сколько секунд Git отвечает о датах этих коммитов. Об остальных он отвечает сразу. */
  const orderDelays = new Map<string, number>();

  async function findTip({ taskId }: { taskId: string }): Promise<TaskTip | DocumentsTrouble> {
    const commit = tips.get(taskId) ?? { reason: "branchMissing" };
    const committedAt = Temporal.Instant.from("2026-01-15T11:00:00Z");
    return typeof commit === "string" ? { origin: "own", commit, committedAt } : commit;
  }
  const read: TaskLawSource["read"] = async ({ taskId }, { commit }) => {
    calls.push(`read ${taskId} ${commit}`);
    return laws.get(taskId) ?? { law: unread, isSettled: false };
  };
  const orderCommits: TaskLawSource["orderCommits"] = async (_clone, commits) => {
    calls.push(`order ${commits.map((commit) => commit[0]).join("")}`);
    const delay = orderDelays.get(commits.join());
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay * 1000));
    return commits.toSorted().map((commit) => ({ commit, committedAt: "2026-01-14T10:00:00Z" }));
  };
  /** Ветка задачи стоит на этом коммите, и закон по нему такой. */
  function settle(taskId: string, tip: string, law: TaskLaw, isSettled = true) {
    tips.set(taskId, tip);
    laws.set(taskId, { law, isSettled });
  }
  const delayOrder = (commits: string[], seconds: number) =>
    orderDelays.set(commits.join(), seconds);
  return {
    tips,
    calls,
    settle,
    delayOrder,
    findTip,
    read,
    orderCommits,
    whenStopped: async () => {},
    stopAll: vi.fn(async () => {}),
  };
}

function createWatch() {
  const source = createSource();
  const messages: TaskLaws[] = [];
  const watch = createTaskLawsWatch({
    source,
    clock: testClock,
    tell: (message) => messages.push(message),
  });
  onTestFinished(() => watch.followOpen([]));
  const last = () => messages.at(-1);
  const lawOf = (taskId: string) => last()?.[0]?.tasks.find((task) => task.taskId === taskId)?.law;
  return { ...watch, source, last, lawOf };
}

// Scenario: observation/task-law / Окно этапа закрыто
test("Окна этапа нет, хотя задачи в работе есть: Git не запускается", async () => {
  const { source, followFactories, last } = createWatch();
  source.settle("170", "t1", known(lawA));
  followFactories([working(bakery, ["170"])]);
  await pass(10);
  expect(source.calls).toEqual([]);
  expect(last()).toEqual([]);
});

// Scenario: observation/task-law / Базовая ветка не сдвигалась
test("Окно этапа открыто: закон задачи в работе известен вместе с датой коммита", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  source.settle("170", "t1", known(lawA));
  followFactories([working(bakery, ["170"]), working(weather, ["9"])]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  expect(last()).toEqual([
    {
      factory: bakery,
      tasks: [{ taskId: "170", law: known(lawA) }],
      commits: [{ commit: lawA, committedAt: "2026-01-14T10:00:00Z" }],
    },
  ]);
});

test("Пока Git не ответил, задачи в списке нет", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  source.settle("170", "t1", known(lawA));
  followFactories([working(bakery, ["170"])]);
  followOpen([fromStation(bakery)]);
  expect(last()).toEqual([{ factory: bakery, tasks: [], commits: [] }]);
});

// Scenario: observation/task-law / Окно этапа закрыто
test("Окно открыто на двух страницах, одну закрыли: слежение продолжается", async () => {
  const { source, followFactories, followOpen, lawOf } = createWatch();
  source.settle("170", "t1", known(lawA));
  followFactories([working(bakery, ["170"])]);
  followOpen([fromStation(bakery), fromStation(bakery)]);
  await pass(0);
  followOpen([fromStation(bakery)]);
  source.settle("170", "t2", known(lawB));
  await pass(2);
  expect(lawOf("170")).toEqual(known(lawB));
});

// Scenario: observation/task-law / Окно этапа закрыто
test("Последнее окно закрыли: Git больше не запускается", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  source.settle("170", "t1", known(lawA));
  followFactories([working(bakery, ["170"])]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  followOpen([]);
  source.settle("170", "t2", known(lawB));
  source.calls.length = 0;
  await pass(10);
  expect(source.calls).toEqual([]);
  expect(last()).toEqual([]);
});

// Scenario: observation/task-law / Задача вернулась в работу при открытом окне
test("Фабрика взяла новую задачу при открытом окне: её закон известен сразу", async () => {
  const { source, followFactories, followOpen, lawOf } = createWatch();
  source.settle("170", "t1", known(lawA));
  source.settle("171", "t5", known(lawB));
  followFactories([working(bakery, ["170"])]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  followFactories([working(bakery, ["170", "171"])]);
  await pass(0);
  expect(lawOf("171")).toEqual(known(lawB));
});

// Scenario: observation/task-law / Задача вернулась в работу при открытом окне
test("В ветке задачи появилась запись: закон узнаётся заново не позже чем через 2 секунды", async () => {
  const { source, followFactories, followOpen, lawOf } = createWatch();
  source.settle("170", "t1", known(lawA));
  followFactories([working(bakery, ["170"])]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  source.settle("170", "t2", known(lawB));
  await pass(2);
  expect(lawOf("170")).toEqual(known(lawB));
});

test("Ветка задачи не менялась, и закон по ней окончателен: второй раз он не читается", async () => {
  const { source, followFactories, followOpen } = createWatch();
  source.settle("170", "t1", known(lawA));
  followFactories([working(bakery, ["170"])]);
  followOpen([fromStation(bakery)]);
  await pass(10);
  expect(source.calls).toEqual(["read 170 t1", "order a"]);
});

// Scenario: observation/task-law / После возврата ещё нет записи
test("После возврата записи ещё нет: закон читается при каждой сверке", async () => {
  const { source, followFactories, followOpen, lawOf } = createWatch();
  source.settle("170", "t1", known(lawA), false);
  followFactories([working(bakery, ["170"])]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  source.settle("170", "t1", known(lawB), false);
  await pass(2);
  expect(lawOf("170")).toEqual(known(lawB));
});

// Scenario: observation/task-law / Одна задача не мешает другой
test("Git отказал на одной задаче из трёх: у двух коммит известен, у третьей нет", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  source.settle("170", "t1", known(lawA));
  source.tips.set("171", { reason: "gitFailed", message: "fatal: сбой" });
  source.settle("172", "t3", known(lawB));
  followFactories([working(bakery, ["170", "171", "172"])]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  expect(last()?.[0]?.tasks).toEqual([
    { taskId: "170", law: known(lawA) },
    { taskId: "171", law: unread },
    { taskId: "172", law: known(lawB) },
  ]);
});

// Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
test("Клон не выбран: документы задач не прочитаны, а Git не запускается", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  followFactories([working(bakery, ["170"], null)]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  expect(last()).toEqual([
    { factory: bakery, tasks: [{ taskId: "170", law: unread }], commits: [] },
  ]);
  expect(source.calls).toEqual([]);
});

test("Задачи в работе неизвестны: законов нет", async () => {
  const { followFactories, followOpen, last } = createWatch();
  followFactories([working(bakery, null)]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  expect(last()).toEqual([{ factory: bakery, tasks: [], commits: [] }]);
});

// Scenario: ui/stage-window / Три разных закона
test("Коммиты идут в том порядке, в каком их расставил Git, и только те, по которым идут задачи", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  source.settle("170", "t1", known(lawB));
  source.settle("171", "t2", known(lawA));
  followFactories([working(bakery, ["170", "171"])]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  expect(last()?.[0]?.commits.map(({ commit }) => commit)).toEqual([lawA, lawB]);
  followFactories([working(bakery, ["170"])]);
  expect(last()?.[0]?.commits.map(({ commit }) => commit)).toEqual([lawB]);
});

// Scenario: ui/stage-window / Три разных закона
test("Ответ о датах для одной задачи пришёл позже ответа для двух: порядок и даты верны", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  source.settle("170", "t1", known(lawB));
  source.settle("171", "t2", known(lawA));
  source.delayOrder([lawB], 1);
  followFactories([working(bakery, ["170"])]);
  followOpen([fromStation(bakery)]);
  await pass(0);
  followFactories([working(bakery, ["170", "171"])]);
  await pass(1);
  expect(last()?.[0]?.commits).toEqual([
    { commit: lawA, committedAt: "2026-01-14T10:00:00Z" },
    { commit: lawB, committedAt: "2026-01-14T10:00:00Z" },
  ]);
});

// Scenario: ui/stage-window / Окно открыто на законе ждущей задачи
test("Окно открыто из карточки ждущей задачи: её закон известен вместе с законами задач в работе", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  source.settle("170", "t1", known(lawA));
  source.settle("155", "t9", known(lawB));
  followFactories([working(bakery, ["170"])]);
  followOpen([fromCard(bakery, "155")]);
  await pass(0);
  expect(last()).toEqual([
    {
      factory: bakery,
      tasks: [
        { taskId: "170", law: known(lawA) },
        { taskId: "155", law: known(lawB) },
      ],
      commits: [
        { commit: lawA, committedAt: "2026-01-14T10:00:00Z" },
        { commit: lawB, committedAt: "2026-01-14T10:00:00Z" },
      ],
    },
  ]);
});

// Scenario: ui/stage-window / Окно открыто на законе задачи в работе
test("Окно открыто из карточки задачи в работе: задача названа один раз", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  source.settle("170", "t1", known(lawA));
  followFactories([working(bakery, ["170"])]);
  followOpen([fromCard(bakery, "170")]);
  await pass(0);
  expect(last()?.[0]?.tasks).toEqual([{ taskId: "170", law: known(lawA) }]);
});

// Scenario: ui/stage-window / Окно открыто на законе ждущей задачи
test("Окно из карточки закрыли, а окно с участка открыто: о ждущей задаче приложение больше не узнаёт", async () => {
  const { source, followFactories, followOpen, last } = createWatch();
  source.settle("155", "t9", known(lawB));
  followFactories([working(bakery, [])]);
  followOpen([fromCard(bakery, "155"), fromStation(bakery)]);
  await pass(0);
  followOpen([fromStation(bakery)]);
  await pass(2);
  expect(last()).toEqual([{ factory: bakery, tasks: [], commits: [] }]);
});

// Scenario: ui/stage-window / Закон задачи из карточки неизвестен
test("Задач фабрики приложение не знает, а окно открыто из карточки: закон её задачи всё равно узнаётся", async () => {
  const { source, followFactories, followOpen, lawOf } = createWatch();
  source.settle("155", "t9", known(lawB));
  followFactories([working(bakery, null)]);
  followOpen([fromCard(bakery, "155")]);
  await pass(0);
  expect(lawOf("155")).toEqual(known(lawB));
});
