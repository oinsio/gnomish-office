import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { testClock } from "../../../tests/fixtures/test-clock.ts";
import { Temporal } from "../../shared/clock.ts";
import type { DocumentsTrouble, OpenTask, ReadRuns, TaskDocuments } from "../documents-contract.ts";
import type { DocumentsSource, TaskTip } from "./documents-source.ts";
import { createDocumentsWatch } from "./documents-watch.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-01-15T12:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);
const [bakery, second, weather] = [
  factory("bakery"),
  factory("bakery", "second"),
  factory("weather"),
];
const withClone = (about: typeof bakery, clone: string | null = `/code/${about.project}`) => ({
  factory: about,
  executable: { clone },
});
const open = (taskId: string, about = bakery): OpenTask => ({ factory: about, taskId });

const committedAt = Temporal.Instant.from("2026-01-15T11:00:00Z");
const gitFailed: DocumentsTrouble = { reason: "gitFailed", message: "fatal: сбой" };

/** Чтение документов, которым управляет тест. Коммит задачи задаётся строкой. */
function createSource() {
  const commits = new Map<string, string | DocumentsTrouble>();
  const calls: string[] = [];
  const timing = { readMs: 0 };
  /** Из какой ветки задача и чем кончится её следующее чтение. */
  const reading: { origin: "own" | "serverCopy"; trouble?: DocumentsTrouble; runs: ReadRuns } = {
    origin: "own",
    runs: { state: "known", list: [] },
  };

  async function findTip({ taskId }: { taskId: string }): Promise<TaskTip | DocumentsTrouble> {
    calls.push(`tip ${taskId}`);
    const commit = commits.get(taskId) ?? { reason: "branchMissing" };
    return typeof commit === "string" ? { origin: reading.origin, commit, committedAt } : commit;
  }

  const read: DocumentsSource["read"] = async ({ clone, taskId }, { commit }) => {
    calls.push(`read ${taskId} ${commit}`);
    if (timing.readMs) await new Promise((resolve) => setTimeout(resolve, timing.readMs));
    if (reading.trouble) return reading.trouble;
    return {
      origin: reading.origin,
      committedAt: committedAt.toString(),
      task: {
        state: "known",
        record: { taskId, title: `${clone} ${commit}`, body: "", decisions: [], outcome: null },
      },
      attempts: { state: "known", list: [], isPartial: false },
      runs: reading.runs,
    };
  };

  return {
    commits,
    calls,
    timing,
    reading,
    findTip,
    read,
    whenStopped: async () => {},
    stopAll: vi.fn(async () => {}),
  };
}

function createWatch() {
  const source = createSource();
  const messages: TaskDocuments[] = [];
  const watch = createDocumentsWatch({
    source,
    clock: testClock,
    tell: (message) => messages.push(message),
  });
  watch.followFactories([withClone(bakery), withClone(second, "/code/bakery"), withClone(weather)]);
  onTestFinished(() => watch.followTasks([]));

  /** Название задачи, если она прочитана, иначе состояние или причина. */
  function known(taskId: string, about = bakery) {
    const found = messages
      .at(-1)
      ?.find((task) => task.taskId === taskId && task.factory === about)?.knowledge;
    if (found?.state !== "known") return found?.state === "unknown" ? found.trouble : found?.state;
    const { task } = found.documents;
    return task.state === "known" ? task.record.title : task.trouble;
  }
  const reads = () => source.calls.filter((call) => call.startsWith("read"));

  return { ...watch, source, known, reads, messages };
}

test("Пока документы читаются, они ещё неизвестны, а потом прочитаны", async () => {
  const { source, followTasks, known } = createWatch();
  source.commits.set("170", "a");
  source.timing.readMs = 100;
  followTasks([open("170")]);
  await pass(0);
  expect(known("170")).toBe("notYet");
  await pass(1);
  expect(known("170")).toBe("/code/bakery a");
});

// Scenario: observation/task-documents / Карточки закрыты, и Git не запускается
test("Карточек нет: ничего не читается", async () => {
  const { source } = createWatch();
  await pass(60);
  expect(source.calls).toEqual([]);
});

// Scenario: observation/task-documents / Клон не выбран
test("Клон не выбран: Git не запускается", async () => {
  const { source, followFactories, followTasks, known } = createWatch();
  followFactories([withClone(bakery, null)]);
  followTasks([open("170")]);
  await pass(10);
  expect(known("170")).toEqual({ reason: "cloneNotChosen" });
  expect(source.calls).toEqual([]);
});

// Scenario: observation/task-documents / Клон не выбран
test("О фабрике ещё ничего не известно: причины отказа нет", async () => {
  const { followTasks, known } = createWatch();
  const late = factory("late");
  followTasks([open("170", late)]);
  await pass(1);
  expect(known("170", late)).toBe("notYet");
});

// Scenario: observation/task-documents / Новая запись при открытой карточке
test("Коммит не изменился за три сверки: документы не читаются заново", async () => {
  const { source, followTasks, reads } = createWatch();
  source.commits.set("170", "a");
  followTasks([open("170")]);
  await pass(6);
  expect(source.calls.filter((call) => call === "tip 170")).toHaveLength(4);
  expect(reads()).toEqual(["read 170 a"]);
});

// Scenario: observation/task-documents / Новая запись при открытой карточке
test("Новый коммит пришёл, пока идёт чтение: потом начинается ещё одно", async () => {
  const { source, followTasks, reads, known } = createWatch();
  source.commits.set("170", "a");
  source.timing.readMs = 3000;
  followTasks([open("170")]);
  await pass(1);
  source.commits.set("170", "b");
  await pass(1.9);
  expect(reads()).toEqual(["read 170 a"]);
  await pass(0.2);
  expect(reads()).toEqual(["read 170 a", "read 170 b"]);
  await pass(3);
  expect(known("170")).toBe("/code/bakery b");
});

// Scenario: observation/task-documents / Новая запись при открытой карточке
test("Карточка одной задачи открыта на двух страницах: Git запускается как для одной", async () => {
  const { source, followTasks } = createWatch();
  source.commits.set("170", "a");
  followTasks([open("170"), open("170")]);
  await pass(1);
  expect(source.calls).toEqual(["tip 170", "read 170 a"]);
});

// Scenario: observation/task-documents / Новая запись при открытой карточке
test("Две фабрики с одним клоном: задача прочитана один раз для обеих", async () => {
  const { source, followTasks, known, reads } = createWatch();
  source.commits.set("170", "a");
  followTasks([open("170"), open("170", second)]);
  await pass(1);
  expect(reads()).toHaveLength(1);
  expect([known("170"), known("170", second)]).toEqual(["/code/bakery a", "/code/bakery a"]);
});

// Scenario: observation/task-documents / Новая запись при открытой карточке
test("Открыты карточки разных задач: отказ одной не мешает другой", async () => {
  const { source, followTasks, known } = createWatch();
  source.commits.set("170", gitFailed).set("171", "a");
  followTasks([open("170"), open("171", weather)]);
  await pass(1);
  expect(known("170")).toEqual(gitFailed);
  expect(known("171", weather)).toBe("/code/weather a");
});

// Scenario: observation/task-documents / Карточку закрыли
test("Карточку закрыли: слежение прекращается, и сведений больше нет", async () => {
  const { source, followTasks, messages } = createWatch();
  source.commits.set("170", "a");
  followTasks([open("170")]);
  await pass(1);
  followTasks([]);
  const before = source.calls.length;
  await pass(10);
  expect(source.calls).toHaveLength(before);
  expect(messages.at(-1)).toEqual([]);
});

// Scenario: observation/task-documents / Карточку закрыли
test("Карточку закрыли, пока шло чтение: прочитанное не приходит", async () => {
  const { source, followTasks, messages } = createWatch();
  source.commits.set("170", "a");
  source.timing.readMs = 1000;
  followTasks([open("170")]);
  await pass(0.5);
  followTasks([]);
  await pass(5);
  expect(messages.at(-1)).toEqual([]);
});

// Scenario: observation/task-documents / Карточку закрыли
test("Карточку закрыли и сразу открыли снова: документы читаются заново", async () => {
  const { source, followTasks, reads } = createWatch();
  source.commits.set("170", "a");
  followTasks([open("170")]);
  await pass(1);
  followTasks([]);
  followTasks([open("170")]);
  await pass(0);
  expect(reads()).toEqual(["read 170 a", "read 170 a"]);
});

// Scenario: observation/task-documents / Карточку закрыли
test("Ветки не было, а потом она появилась: документы прочитаны при следующей сверке", async () => {
  const { source, followTasks, known } = createWatch();
  followTasks([open("170")]);
  await pass(1);
  expect(known("170")).toEqual({ reason: "branchMissing" });
  source.commits.set("170", "a");
  await pass(1);
  expect(known("170")).toBe("/code/bakery a");
});

test("Человек выбрал другой клон: документы читаются из него", async () => {
  const { source, followFactories, followTasks, known } = createWatch();
  source.commits.set("170", "a");
  followTasks([open("170")]);
  await pass(1);
  followFactories([withClone(bakery, "/code/other")]);
  await pass(0);
  expect(known("170")).toBe("/code/other a");
});

// Scenario: observation/task-documents / Git завершился с ошибкой при чтении документов
test("Git отказал один раз: документы того же коммита прочитаны при следующей сверке", async () => {
  const { source, followTasks, known } = createWatch();
  source.commits.set("170", "a");
  source.reading.trouble = gitFailed;
  followTasks([open("170")]);
  await pass(1);
  expect(known("170")).toEqual(gitFailed);
  delete source.reading.trouble;
  await pass(1);
  expect(known("170")).toBe("/code/bakery a");
});

// Scenario: observation/task-documents / Фабрика убрала документы перед доставкой
test("Документов в коммите нет: второй раз он не читается", async () => {
  const { source, followTasks, known, reads } = createWatch();
  source.commits.set("170", "a");
  source.reading.trouble = { reason: "noDocuments" };
  followTasks([open("170")]);
  await pass(6);
  expect(known("170")).toEqual({ reason: "noDocuments" });
  expect(reads()).toHaveLength(1);
});

// Scenario: observation/task-documents / Есть и своя ветка, и копия
test("Своя ветка появилась на том же коммите, что и копия: документы прочитаны из неё", async () => {
  const { source, followTasks, messages } = createWatch();
  source.commits.set("170", "a");
  source.reading.origin = "serverCopy";
  followTasks([open("170")]);
  await pass(1);
  source.reading.origin = "own";
  await pass(2);
  expect(messages.at(-1)?.[0]?.knowledge).toMatchObject({ documents: { origin: "own" } });
});

test("Приложение завершается: слежение прекращается, а Git остановлен", async () => {
  const { source, followTasks, stopPrograms } = createWatch();
  source.commits.set("170", "a");
  followTasks([open("170")]);
  await pass(1);
  await stopPrograms();
  const before = source.calls.length;
  await pass(10);
  expect(source.calls).toHaveLength(before);
  expect(source.stopAll).toHaveBeenCalledOnce();
});

// Scenario: ui/task-card / Подходы узнать не удалось
test("Подходы не прочитаны: документы того же коммита читаются при следующей сверке снова", async () => {
  const { source, followTasks, reads } = createWatch();
  source.commits.set("170", "a");
  source.reading.runs = { state: "unknown" };
  followTasks([open("170")]);
  await pass(1);
  expect(reads()).toHaveLength(1);
  source.reading.runs = { state: "known", list: [] };
  await pass(6);
  expect(reads()).toHaveLength(2);
});
