import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { testClock } from "../../../tests/fixtures/test-clock.ts";
import type { AwaitingTasks, Factory } from "../contract.ts";
import type { AskingTarget } from "./awaiting-knowledge.ts";
import { createAwaitingWatch } from "./awaiting-watch.ts";
import type { BoardRun } from "./board-run.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-01-15T12:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);

const board = (...numbers: number[]): BoardRun => {
  const awaitingHuman = numbers.map((number) => ({ id: `t#${number}`, title: "", parkReason: "" }));
  return {
    end: "exited",
    code: 0,
    output: JSON.stringify({ version: 1, awaitingHuman }),
    errors: "",
  };
};
const failure: BoardRun = { end: "exited", code: 1, output: "", errors: "tracker unreachable" };

/** Исполняемые файлы, которые отвечают, когда скажет тест. */
function createPrograms() {
  const started: {
    target: AskingTarget;
    answer: (run: BoardRun) => void;
    stop: ReturnType<typeof vi.fn<() => Promise<void>>>;
  }[] = [];
  const startBoard = (target: AskingTarget) => {
    const { promise, resolve } = Promise.withResolvers<BoardRun>();
    const stop = vi.fn(async () => resolve({ end: "exited", code: null, output: "", errors: "" }));
    started.push({ target, answer: resolve, stop });
    return { run: promise, stop };
  };
  const answer = async (index: number, run: BoardRun) => {
    started[index]?.answer(run);
    await pass(0);
  };
  return {
    startBoard,
    started,
    clones: () => started.map(({ target }) => target.clone),
    answer,
  };
}

const bakery = factory("bakery");
const second = factory("bakery", "second");
const weather = factory("weather");

type Shown = { clone?: string | null; path?: string; isOpen?: boolean; taskIds?: string[] };

/** Фабрика, у которой всё на месте, кроме названного. */
function followed(about: Factory, { clone = `/${about.project}`, path, ...rest }: Shown = {}) {
  const location = clone && { path: path ?? `${clone}/gnomish`, presence: "found" as const };
  const clones = [`/${about.project}`, "/runner"];
  return {
    factory: about,
    executable: { clones, clone, path: "gnomish", location: location || null },
    isOpen: false,
    taskIds: [],
    ...rest,
  };
}

function createWatch() {
  const programs = createPrograms();
  let last: AwaitingTasks = [];
  const watch = createAwaitingWatch({
    startBoard: programs.startBoard,
    clock: testClock,
    tell: (tasks) => {
      last = tasks;
    },
  });
  onTestFinished(() => watch.stop());
  const about = (wanted: Factory) => last.find((known) => known.factory === wanted);
  const numbersOf = (wanted: Factory) => {
    const knowledge = about(wanted)?.knowledge;
    return knowledge && "list" in knowledge
      ? knowledge.list.tasks.map(({ taskNumber }) => taskNumber)
      : undefined;
  };
  return {
    ...watch,
    programs,
    stateOf: (wanted: Factory) => about(wanted)?.knowledge.state,
    numbersOf,
    about,
  };
}

test("Пока ответа нет, приложение узнаёт, а потом список известен", async () => {
  const { follow, programs, about } = createWatch();
  follow([followed(bakery)]);
  expect(about(bakery)).toEqual({
    factory: bakery,
    knowledge: { state: "notYet" },
    isAsking: true,
  });
  await pass(5);
  await programs.answer(0, board(155));
  expect(about(bakery)).toEqual({
    factory: bakery,
    knowledge: {
      state: "known",
      list: {
        tasks: [{ taskId: "t#155", taskNumber: "155", title: "", stopReason: null }],
        mayBeIncomplete: false,
      },
      receivedAt: "2026-01-15T12:00:05Z",
    },
    isAsking: false,
  });
});

// Scenario: observation/awaiting-tasks / Исполняемый файл не отвечает
test("Исполняемый файл не отвечает: 29 секунд ждём, на тридцатой останавливаем", async () => {
  const { follow, programs, about } = createWatch();
  follow([followed(bakery)]);
  await pass(29);
  expect(about(bakery)).toMatchObject({ knowledge: { state: "notYet" }, isAsking: true });
  expect(programs.started[0]?.stop).not.toHaveBeenCalled();
  await pass(1);
  expect(about(bakery)).toMatchObject({
    knowledge: { state: "unknown", trouble: { reason: "silent" } },
    isAsking: false,
  });
  expect(programs.started[0]?.stop).toHaveBeenCalledOnce();
});

// Scenario: observation/awaiting-tasks / Две фабрики одного проекта
test("Две фабрики одного проекта: один клон и один исполняемый файл", async () => {
  const { follow, programs, numbersOf } = createWatch();
  follow([followed(bakery), followed(second)]);
  await programs.answer(0, board(155));
  expect(programs.started).toHaveLength(1);
  expect([numbersOf(bakery), numbersOf(second)]).toEqual([["155"], ["155"]]);
});

// Скрытая фабрика пропадает из найденных, поэтому здесь её просто перестают называть.
// Scenario: observation/hidden-factories / Исполняемый файл скрытой фабрики не запускается
test("Фабрику скрыли при открытой странице: 5 минут исполняемый файл ради неё не запускается", async () => {
  const { follow, programs } = createWatch();
  follow([followed(bakery, { isOpen: true }), followed(weather)]);
  await programs.answer(0, board(155));
  await programs.answer(1, board(156));
  follow([followed(weather)]);
  await pass(300);
  expect(programs.clones()).toEqual(["/bakery", "/weather", "/weather"]);
});

// Scenario: observation/hidden-factories / Клон общий со скрытой фабрикой
test("Скрыты обе фабрики одного клона: запусков для него больше нет", async () => {
  const { follow, programs } = createWatch();
  follow([followed(bakery), followed(second)]);
  await programs.answer(0, board(155));
  follow([]);
  await pass(300);
  expect(programs.clones()).toEqual(["/bakery"]);
});

// Scenario: observation/awaiting-tasks / Две фабрики одного проекта
test.each([
  ["разные исполняемые файлы", { path: "/opt/gnomish" }],
  ["разные клоны", { clone: "/runner", path: "/bakery/gnomish" }],
])("Две фабрики одного проекта: %s", async (_case, changed) => {
  const { follow, programs, numbersOf } = createWatch();
  follow([followed(bakery), followed(second, changed)]);
  await programs.answer(0, board(155));
  await programs.answer(1, board(161));
  expect([numbersOf(bakery), numbersOf(second)]).toEqual([["155"], ["161"]]);
});

// Scenario: observation/awaiting-tasks / Человек открыл другую фабрику
test.each([
  { open: "первая", first: { isOpen: true }, other: {}, times: 2 },
  { open: "вторая", first: {}, other: { isOpen: true }, times: 2 },
  { open: "ни одной", first: {}, other: {}, times: 1 },
])("Человек открыл другую фабрику: из двух с одним клоном открыта $open", async (shown) => {
  const { follow, programs } = createWatch();
  follow([followed(bakery, shown.first), followed(second, shown.other)]);
  await programs.answer(0, board());
  await pass(60);
  expect(programs.started).toHaveLength(shown.times);
});

test("Снимок ненадолго перестал читаться: это не событие фабрики", async () => {
  const { follow, programs } = createWatch();
  follow([followed(bakery, { taskIds: ["a"] })]);
  await programs.answer(0, board());
  const unreadable = { ...followed(bakery), taskIds: undefined };
  follow([unreadable]);
  follow([followed(bakery, { taskIds: ["a"] })]);
  expect(programs.started).toHaveLength(1);
  follow([unreadable]);
  follow([followed(bakery, { taskIds: [] })]);
  expect(programs.started).toHaveLength(2);
});

// Scenario: observation/awaiting-tasks / Фабрика взяла задачу после ответа
test("Фабрика взяла задачу после ответа: спрашивают все фабрики её проекта и только их", async () => {
  const { follow, programs } = createWatch();
  const show = (taskIds: string[]) =>
    follow([followed(bakery), followed(second, { clone: "/runner", taskIds }), followed(weather)]);
  show([]);
  for (const index of [0, 1, 2]) await programs.answer(index, board());
  show(["a"]);
  expect(programs.clones().slice(3)).toEqual(["/bakery", "/runner"]);
});

// Scenario: observation/awaiting-tasks / Две фабрики одного проекта
test("Две фабрики одного проекта: событие одной запускает общий исполняемый файл один раз", async () => {
  const { follow, programs } = createWatch();
  const show = (taskIds: string[]) => follow([followed(bakery, { taskIds }), followed(second)]);
  show([]);
  await programs.answer(0, board());
  show(["a"]);
  await programs.answer(1, board());
  expect(programs.started).toHaveLength(2);
});

// Scenario: observation/awaiting-tasks / Человек просит обновить
test("Человек просит обновить: спрашивают только эту фабрику, а прежний список виден", async () => {
  const { follow, askNow, programs, about, numbersOf } = createWatch();
  const factories = [followed(bakery), followed(weather)];
  follow(factories);
  await programs.answer(0, board(155));
  await programs.answer(1, board());
  askNow(bakery);
  follow(factories);
  expect(programs.clones().slice(2)).toEqual(["/bakery"]);
  expect(numbersOf(bakery)).toEqual(["155"]);
  expect([about(bakery)?.isAsking, about(weather)?.isAsking]).toEqual([true, false]);
});

test("Человек просит обновить: страница сразу узнаёт, что запрос начался", async () => {
  const { follow, askNow, programs, about } = createWatch();
  follow([followed(bakery)]);
  await programs.answer(0, board());
  expect(about(bakery)?.isAsking).toBe(false);
  askNow(bakery);
  expect(about(bakery)?.isAsking).toBe(true);
});

// Scenario: observation/awaiting-tasks / Человек просит обновить
test("Человек просит обновить: клон не выбран, поэтому запуска нет и причина прежняя", () => {
  const { follow, askNow, programs, about } = createWatch();
  follow([followed(bakery, { clone: null })]);
  askNow(bakery);
  expect(programs.started).toEqual([]);
  expect(about(bakery)).toMatchObject({
    knowledge: { state: "unknown", trouble: { reason: "cloneNotChosen" } },
    isAsking: false,
  });
});

// Scenario: observation/awaiting-tasks / Человек поменял клон после удачного ответа
test.each([
  ["клон", { clone: "/runner" }],
  ["путь к исполняемому файлу", { path: "/opt/gnomish" }],
])("Человек поменял %s: прежний список забыт, даже если выбор вернули", async (_case, changed) => {
  const { follow, programs, stateOf } = createWatch();
  follow([followed(bakery)]);
  await programs.answer(0, board(155));
  follow([followed(bakery, changed)]);
  expect(stateOf(bakery)).toBe("notYet");
  follow([followed(bakery)]);
  expect(stateOf(bakery)).toBe("notYet");
});

// Scenario: observation/awaiting-tasks / Человек поменял клон после удачного ответа
test("Человек поменял клон, пока шёл запрос: ответ прежнего клона отброшен", async () => {
  const { follow, programs, stateOf, numbersOf } = createWatch();
  follow([followed(bakery)]);
  follow([followed(bakery, { clone: "/runner" })]);
  await programs.answer(0, board(155));
  expect(stateOf(bakery)).toBe("notYet");
  await programs.answer(1, board(161));
  expect(numbersOf(bakery)).toEqual(["161"]);
});

// Scenario: observation/awaiting-tasks / Трекер стал недоступен
test("Трекер стал недоступен: прежний список остался, а у нового приложения его нет", async () => {
  const { follow, askNow, programs, stateOf, numbersOf } = createWatch();
  follow([followed(bakery)]);
  await programs.answer(0, board(155));
  askNow(bakery);
  await programs.answer(1, failure);
  expect(stateOf(bakery)).toBe("outdated");
  expect(numbersOf(bakery)).toEqual(["155"]);
  const restarted = createWatch();
  restarted.follow([followed(bakery)]);
  await restarted.programs.answer(0, failure);
  expect(restarted.stateOf(bakery)).toBe("unknown");
});

// Scenario: observation/awaiting-tasks / Исполняемый файл одной фабрики молчит
test("Приложение завершают, пока исполняемые файлы работают: оно останавливает все", async () => {
  const { follow, programs, stopPrograms } = createWatch();
  follow([followed(bakery), followed(weather)]);
  await programs.answer(1, board());
  await stopPrograms();
  expect(programs.started[0]?.stop).toHaveBeenCalledOnce();
  expect(programs.started[1]?.stop).not.toHaveBeenCalled();
});

test("Приложение завершают после события фабрики: новый исполняемый файл не запускается", async () => {
  const { follow, programs, stopPrograms } = createWatch();
  follow([followed(bakery, { taskIds: ["a"] })]);
  follow([followed(bakery, { taskIds: [] })]);
  await stopPrograms();
  await pass(1);
  expect(programs.started).toHaveLength(1);
});
