import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { pipelineFiles, simplePipeline } from "../../../tests/fixtures/pipeline-files.ts";
import {
  bakery,
  cloneOf,
  createWatch,
  failed,
  failure,
  openPage,
  pass,
  testStart,
  weather,
  withClone,
  withoutClones,
} from "../../../tests/fixtures/pipeline-watching.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: testStart });
});
afterEach(() => {
  vi.useRealTimers();
});

test("Пока Git не ответил, приложение узнаёт конвейер, а потом он известен", async () => {
  const { git, follow, stagesOf, messages } = createWatch();
  git.commitStages(cloneOf(bakery), ["specify", "deliver"]);
  git.open(cloneOf(bakery)).delayMs = 100;
  follow([withClone(bakery)]);
  await pass(0);
  expect(stagesOf(bakery)).toBe("notYet");
  await pass(1);
  expect(stagesOf(bakery)).toEqual(["specify", "deliver"]);
  expect(messages.at(-1)).toMatchObject({ checkIntervalSeconds: 60, brokenSettingsFile: null });
});

test("Фабрик нет: промежуток сверки всё равно известен", async () => {
  const { follow, messages } = createWatch(300);
  follow([]);
  await pass(0);
  expect(messages.at(-1)).toEqual({
    factories: [],
    checkIntervalSeconds: 300,
    brokenSettingsFile: null,
  });
});

// Scenario: observation/pipeline-reading / Клон не выбран
// Scenario: observation/pipeline-reading / У проекта нет клонов
test("Клон не выбран, и клонов нет: Git не запускается", async () => {
  const { git, follow, troubleOf } = createWatch();
  follow([withClone(bakery, null), withoutClones(weather)]);
  await pass(120);
  expect(troubleOf(bakery)).toEqual({ reason: "cloneNotChosen" });
  expect(troubleOf(weather)).toEqual({ reason: "noClones" });
  expect(git.runs).toEqual([]);
});

describe("Свежесть конвейера", () => {
  // Scenario: observation/pipeline-reading / В ветку пришёл новый коммит
  test("В ветку пришёл новый коммит", async () => {
    const { git, stagesOf } = await openPage();
    git.commitStages(cloneOf(bakery), ["specify", "review", "deliver"]);
    await pass(61);
    expect(stagesOf(bakery)).toEqual(["specify", "review", "deliver"]);
  });

  // Scenario: observation/pipeline-reading / Предел изменился в новом коммите
  test.each([
    ["другой", "20", 20],
    ["тот же", "4", 4],
  ])("Предел изменился в новом коммите: %s", async (_case, written, limit) => {
    const { git, follow, knowledgeOf } = createWatch();
    const commitLimit = (workLimit: string) =>
      git.commit(cloneOf(bakery), pipelineFiles({ ...simplePipeline(["specify"]), workLimit }));
    commitLimit("4");
    follow([withClone(bakery)]);
    await pass(1);
    expect(knowledgeOf(bakery)).toMatchObject({ state: "known", workLimit: 4 });
    const commit = commitLimit(written);
    await pass(61);
    expect(knowledgeOf(bakery)).toMatchObject({ state: "known", commit, workLimit: limit });
  });

  // Scenario: observation/pipeline-reading / Открытых страниц нет, и Git не запускается
  test("Открытых страниц нет, и Git не запускается", async () => {
    const { git, stop } = await openPage();
    stop();
    const before = git.runs.length;
    await pass(120);
    expect(git.runs).toHaveLength(before);
  });
});

describe("Отказ и повтор после него", () => {
  // Scenario: observation/pipeline-reading / Конвейер перестал читаться
  // Scenario: observation/pipeline-reading / Отказ одного конвейера не мешает остальным
  test("Конвейер перестал читаться", async () => {
    const { git, troubleOf } = await openPage();
    const files = pipelineFiles(simplePipeline(["specify", "deliver"]));
    files.delete("stages/deliver/stage.yaml");
    git.commit(cloneOf(bakery), files);
    await pass(61);
    const file = ".gnomish/stages/deliver/stage.yaml";
    expect(troubleOf(bakery)).toEqual({ reason: "brokenFile", file });
  });

  // Scenario: observation/pipeline-reading / Git не отвечает
  test("Git не отвечает", async () => {
    const { git, follow, troubleOf } = createWatch();
    git.open(cloneOf(bakery)).delayMs = 3_600_000;
    follow([withClone(bakery)]);
    await pass(29);
    expect(troubleOf(bakery)).toBe("notYet");
    await pass(1);
    expect(troubleOf(bakery)).toEqual({ reason: "gitSilent" });
    expect(git.runs[0]?.isStopped).toBe(true);
  });

  // Scenario: observation/pipeline-reading / Git заработал после отказа
  test("Git заработал после отказа", async () => {
    const { git, follow, stagesOf, troubleOf } = createWatch();
    git.commitStages(cloneOf(bakery), ["specify", "deliver"]);
    git.open(cloneOf(bakery)).failure = failure;
    follow([withClone(bakery)]);
    await pass(1);
    expect(troubleOf(bakery)).toEqual(failed);
    git.open(cloneOf(bakery)).failure = undefined;
    await pass(60);
    expect(stagesOf(bakery)).toEqual(["specify", "deliver"]);
  });

  const clone = cloneOf(bakery);

  // Scenario: observation/pipeline-reading / Git отказывает раз за разом
  test("Git отказывает раз за разом: 180 секунд и сутки", async () => {
    const { git, follow, troubleOf, checkTimes } = createWatch();
    git.open(clone).failure = failure;
    follow([withClone(bakery)]);
    await pass(180);
    expect(checkTimes()).toEqual([0, 60, 120, 180]);
    await pass(86_400 - 180);
    expect(checkTimes()).toHaveLength(1441);
    expect(troubleOf(bakery)).toEqual(failed);
  });

  // Scenario: observation/pipeline-reading / Клон появился по своему пути
  test("Клон появился по своему пути", async () => {
    const { git, follow, stagesOf, troubleOf } = createWatch();
    follow([withClone(bakery)]);
    await pass(1);
    expect(troubleOf(bakery)).toEqual({ reason: "noRepository", path: clone });
    git.commitStages(clone, ["specify", "deliver"]);
    await pass(60);
    expect(stagesOf(bakery)).toEqual(["specify", "deliver"]);
  });

  // Scenario: observation/pipeline-reading / Git молчит дольше промежутка сверки
  test("Git молчит дольше промежутка сверки: следующая попытка начинается сразу после прежней", async () => {
    const { git, follow, checkTimes } = createWatch(10);
    git.open(clone).delayMs = 3_600_000;
    follow([withClone(bakery)]);
    await pass(25);
    expect(checkTimes()).toEqual([0]);
    await pass(10);
    expect(checkTimes()).toEqual([0, 30]);
  });
});

describe("Промежуток сверки", () => {
  // Scenario: observation/pipeline-reading / До конца промежутка приложение не сверяет
  // Scenario: observation/pipeline-reading / Новый конвейер виден после заданного промежутка
  test("До конца промежутка приложение не сверяет, а после него новый конвейер виден", async () => {
    const { git, stagesOf } = await openPage(300);
    git.commitStages(cloneOf(bakery), ["specify", "review", "deliver"]);
    await pass(240);
    expect(stagesOf(bakery)).toEqual(["specify", "deliver"]);
    await pass(61);
    expect(stagesOf(bakery)).toEqual(["specify", "review", "deliver"]);
  });

  // Scenario: observation/pipeline-reading / Промежуток сверки уменьшили
  test("Промежуток сверки уменьшили: срок прошёл, поэтому сверка идёт сразу", async () => {
    const { git, stagesOf, setCheckInterval, messages } = await openPage(3600);
    git.commitStages(cloneOf(bakery), ["specify", "review", "deliver"]);
    await pass(30);
    expect(await setCheckInterval(10)).toEqual({ outcome: "accepted" });
    await pass(1);
    expect(stagesOf(bakery)).toEqual(["specify", "review", "deliver"]);
    expect(messages.at(-1)?.checkIntervalSeconds).toBe(10);
  });

  // Scenario: observation/pipeline-reading / Промежуток сверки уменьшили
  test.each([
    ["увеличили с 60 до 300 через 30 секунд", 60, 300, [0, 300]],
    ["уменьшили с 300 до 100 через 30 секунд", 300, 100, [0, 100, 200, 300]],
  ])("Промежуток %s: срок считается от последней сверки", async (_case, before, after, times) => {
    const { setCheckInterval, checkTimes } = await openPage(before);
    await pass(29);
    await setCheckInterval(after);
    await pass(280);
    expect(checkTimes()).toEqual(times);
  });

  // Scenario: observation/pipeline-reading / До конца промежутка приложение не сверяет
  test("Промежуток сменили, пока идёт чтение: вторая сверка того же клона не начинается", async () => {
    const { git, follow, setCheckInterval, checkTimes } = createWatch(3600);
    git.open(cloneOf(bakery)).delayMs = 20_000;
    follow([withClone(bakery)]);
    await pass(15);
    await setCheckInterval(10);
    await pass(4);
    expect(checkTimes()).toEqual([0]);
  });
});
