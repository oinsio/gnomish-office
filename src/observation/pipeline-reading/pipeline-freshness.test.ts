import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  bakery,
  cloneOf,
  createWatch,
  openPage,
  pass,
  second,
  testStart,
  withClone,
} from "../../../tests/fixtures/pipeline-watching.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: testStart });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Свежесть конвейера", () => {
  // Scenario: observation/pipeline-reading / В ветку пришёл новый коммит
  test("Коммит не сменился за 5 минут: файлы конвейера читались один раз", async () => {
    const { git, checkTimes } = await openPage();
    await pass(300);
    expect(checkTimes()).toEqual([0, 60, 120, 180, 240, 300]);
    const pipelineReadings = git.runs.filter(({ input }) => input.includes("pipeline.yaml"));
    expect(pipelineReadings).toHaveLength(1);
  });

  // Scenario: observation/pipeline-reading / В ветку пришёл новый коммит
  test("Коммит сменился, а файлы прежние: этапы те же, коммит и дата новые", async () => {
    const { git, stagesOf, knowledgeOf } = await openPage();
    const commit = git.commitStages(cloneOf(bakery), ["specify", "deliver"]);
    await pass(61);
    expect(stagesOf(bakery)).toEqual(["specify", "deliver"]);
    expect(knowledgeOf(bakery)).toMatchObject({ commit, committedAt: "2026-01-02T00:00:00Z" });
  });

  // Scenario: observation/pipeline-reading / В ветку пришёл новый коммит
  test("Коммит сменился, пока шло чтение прежнего: новый прочитан при следующей сверке", async () => {
    const { git, follow, stagesOf } = createWatch();
    git.commitStages(cloneOf(bakery), ["specify", "deliver"]);
    // На чтение уходит шесть запусков. Коммит меняется после третьего, когда прежний уже найден.
    git.open(cloneOf(bakery)).delayMs = 1000;
    follow([withClone(bakery)]);
    await pass(3);
    // Прежний коммит остаётся в хранилище под другой веткой.
    const { branches } = git.open(cloneOf(bakery));
    const [[, before] = ["", undefined]] = branches;
    if (before) branches.set("old", before);
    git.commitStages(cloneOf(bakery), ["specify", "review", "deliver"]);
    await pass(10);
    expect(stagesOf(bakery)).toEqual(["specify", "deliver"]);
    await pass(60);
    expect(stagesOf(bakery)).toEqual(["specify", "review", "deliver"]);
  });

  // Scenario: observation/pipeline-reading / В ветку пришёл новый коммит
  test("Один клон у двух фабрик: сверка одна, конвейер у обеих", async () => {
    const { git, follow, stagesOf, checkTimes } = createWatch();
    git.commitStages(cloneOf(bakery), ["specify"]);
    follow([withClone(bakery), withClone(second)]);
    await pass(61);
    expect([stagesOf(bakery), stagesOf(second)]).toEqual([["specify"], ["specify"]]);
    expect(checkTimes()).toEqual([0, 60]);
  });

  // Scenario: observation/hidden-factories / Клон общий со скрытой фабрикой
  test("Обе фабрики одного клона скрыли: Git для него больше не запускается", async () => {
    const { follow, checkTimes } = await openPage();
    follow([]);
    await pass(300);
    expect(checkTimes()).toEqual([0]);
  });

  // Сведения о фабриках приходят каждую секунду, и каждый раз фабрики называются заново.
  test("Фабрики называют каждую секунду: сверки идут по расписанию", async () => {
    const { follow, checkTimes } = await openPage();
    await pass(1);
    follow([withClone(bakery)]);
    await pass(60);
    follow([withClone(bakery)]);
    expect(checkTimes()).toEqual([0, 60]);
  });

  // Scenario: observation/pipeline-reading / Человек выбрал другой клон
  test("Человек выбрал клон, у которого конвейер неизвестен: прежний не показан", async () => {
    const { follow, troubleOf } = await openPage();
    follow([withClone(bakery, "/code/runner")]);
    expect(troubleOf(bakery)).toBe("notYet");
    await pass(1);
    expect(troubleOf(bakery)).toEqual({ reason: "noRepository", path: "/code/runner" });
  });

  // Scenario: observation/pipeline-reading / Открытых страниц нет, и Git не запускается
  test("Последнюю страницу закрыли во время чтения: оно заканчивается, новых сверок нет", async () => {
    const { git, follow, stop, messages, checkTimes } = createWatch();
    git.commitStages(cloneOf(bakery), ["specify"]);
    git.open(cloneOf(bakery)).delayMs = 1000;
    follow([withClone(bakery)]);
    await pass(1);
    stop();
    const told = messages.length;
    await pass(300);
    expect(git.runs.length).toBeGreaterThan(1);
    expect(git.runs.some(({ isStopped }) => isStopped)).toBe(false);
    expect(checkTimes()).toEqual([0]);
    expect(messages).toHaveLength(told);
  });

  test("Страницу закрыли и открыли, пока шло чтение: второе чтение ждёт конца первого", async () => {
    const { git, follow, stop, stagesOf, checkTimes } = createWatch();
    git.commitStages(cloneOf(bakery), ["specify"]);
    git.open(cloneOf(bakery)).delayMs = 1000;
    follow([withClone(bakery)]);
    await pass(1);
    stop();
    follow([withClone(bakery)]);
    await pass(20);
    expect(stagesOf(bakery)).toEqual(["specify"]);
    expect(checkTimes()).toEqual([0, 6]);
  });

  test("Человек вернул прежний клон: о нём узнаём заново, старый конвейер не показан", async () => {
    const { follow, stagesOf } = await openPage();
    follow([withClone(bakery, "/code/runner")]);
    follow([withClone(bakery)]);
    expect(stagesOf(bakery)).toBe("notYet");
    await pass(1);
    expect(stagesOf(bakery)).toEqual(["specify", "deliver"]);
  });

  test("Страницу открыли снова: сверка идёт сразу", async () => {
    const { follow, stop, checkTimes } = await openPage();
    stop();
    await pass(9);
    follow([withClone(bakery)]);
    await pass(1);
    expect(checkTimes()).toEqual([0, 10]);
  });
});
