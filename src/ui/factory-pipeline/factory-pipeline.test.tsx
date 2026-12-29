// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { factory, factoryList } from "../../../tests/fixtures/factory-lists.ts";
import { plainArbiter, plainCheck, plainStage } from "../../../tests/fixtures/plain-stage.ts";
import { factoryDetails, openSettings } from "../../../tests/fixtures/show-office.tsx";
import type { Factory } from "../../observation/contract.ts";
import type { PipelineKnowledge, PipelineTrouble } from "../../observation/pipeline-contract.ts";
import type { Check, DescribedCheck, Stage } from "../../workshop/pipeline.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const bakery = factory("bakery");
const weather = factory("weather");

const check = (changed: Partial<DescribedCheck> = {}): Check =>
  plainCheck({ comment: "Все тесты проходят", ...changed });

/** На часах человека время на пять часов больше, поэтому у него уже пятнадцатое января. */
const knownOf = (stages: Stage[]): PipelineKnowledge => ({
  state: "known",
  pipeline: { stages },
  workLimit: 10,
  commit: "3bb10ebb00000000000000000000000000000000",
  committedAt: "2026-01-14T21:30:00Z",
});
const known = (...names: string[]) => knownOf(names.map((name) => plainStage(name)));
const unknown = (trouble: PipelineTrouble): PipelineKnowledge => ({ state: "unknown", trouble });

const about = (...factories: [Factory, PipelineKnowledge][]) => ({
  list: factoryList(factories.map(([named]) => named)),
  details: factoryDetails(factories.map(([named]) => ({ factory: named }))),
  pipelines: {
    factories: factories.map(([named, knowledge]) => ({ factory: named, knowledge })),
    checkIntervalSeconds: 60,
    brokenSettingsFile: null,
  },
});

const settingsOf = (name: string) => within(screen.getByRole("group", { name }));
const line = (name = "bakery") => settingsOf(name).getByRole("button", { name: /коммит|commit/ });
const isExpanded = (name = "bakery") => line(name).getAttribute("aria-expanded");
const textsOf = (selector: string) =>
  Array.from(document.querySelectorAll(selector), ({ textContent }) => textContent);
/** Подписи первого этапа, а потом его проверки. */
const marks = () => textsOf(".stages > li:first-child .stage-title > :not(.stage-name)");
const checkTexts = () =>
  Array.from(document.querySelectorAll(".checks > li"), (item) =>
    Array.from(item.children, ({ textContent }) => textContent),
  );

async function openStages(knowledge: PipelineKnowledge, language = "ru") {
  const page = openSettings({ ...about([bakery, knowledge]), language });
  await page.user.click(line());
  return page;
}

describe("Строка об этапах", () => {
  // Scenario: ui/factory-pipeline / Форма числа этапов
  test.each([
    [11, "11 этапов"],
    [12, "12 этапов"],
    [22, "22 этапа"],
    [100, "100 этапов"],
  ])("Этапов %i", (count, text) => {
    const names = Array.from({ length: count }, (_, index) => `stage-${index}`);
    openSettings(about([bakery, known(...names)]));
    expect(within(line()).getByText(text)).toBeTruthy();
  });

  // Scenario: ui/factory-pipeline / Строка называет число этапов и коммит
  test.each([
    ["ru", "коммит 3bb10eb от 15 янв. 2026 г."],
    ["en", "commit 3bb10eb of Jan 15, 2026"],
  ])("Местная дата коммита на языке %s", (language, text) => {
    openSettings({ ...about([bakery, known("specify")]), language });
    expect(within(line()).getByText(text)).toBeTruthy();
  });

  // Scenario: ui/factory-pipeline / Конвейер ещё читается
  test("Конвейер ещё читается, и сведений о конвейерах ещё нет", () => {
    const { update } = openSettings(about([bakery, { state: "notYet" }]));
    expect(settingsOf("bakery").getByText("Узнаём этапы")).toBeTruthy();
    update({ pipelines: undefined });
    expect(settingsOf("bakery").getByText("Узнаём этапы")).toBeTruthy();
  });
});

describe("Список этапов", () => {
  // Scenario: ui/factory-pipeline / Развёрнутый список обновляется сам
  test("Развёрнутый список обновляется сам", async () => {
    const { update } = await openStages(known("specify", "deliver"));
    expect(textsOf(".stage-name")).toEqual(["specify", "deliver"]);
    update(about([bakery, known("specify", "review", "deliver")]));
    expect(textsOf(".stage-name")).toEqual(["specify", "review", "deliver"]);
    expect(isExpanded()).toBe("true");
  });

  // Scenario: ui/factory-pipeline / Человек разворачивает и сворачивает список
  test("Конвейер стал неизвестен, потом снова известен: список свёрнут", async () => {
    const { update } = await openStages(known("specify"));
    update(about([bakery, unknown({ reason: "gitMissing" })]));
    expect(textsOf(".stage-name")).toEqual([]);
    update(about([bakery, known("specify")]));
    expect(isExpanded()).toBe("false");
  });

  // Scenario: ui/factory-pipeline / Списки двух фабрик независимы
  test("Развёрнуты оба списка, свёрнут один: второй остаётся развёрнутым", async () => {
    const { user } = openSettings(about([bakery, known("specify")], [weather, known("deliver")]));
    await user.click(line("bakery"));
    await user.click(line("weather"));
    await user.click(line("bakery"));
    expect(textsOf(".stage-name")).toEqual(["deliver"]);
  });

  // Scenario: ui/factory-pipeline / Развёрнутый список обновляется сам
  test("Развёрнутую фабрику скрыли и вернули: список свёрнут", async () => {
    const { update } = await openStages(known("specify"));
    update(about());
    update(about([bakery, known("specify")]));
    expect(isExpanded()).toBe("false");
  });
});

describe("Этап в списке", () => {
  // Scenario: ui/factory-pipeline / Пометки об арбитре и контрольной точке
  test.each([
    ["нет", null, false, []],
    ["есть", plainArbiter(), false, ["арбитр"]],
    ["нет", null, true, ["контрольная точка"]],
    ["есть", plainArbiter(), true, ["арбитр", "контрольная точка"]],
  ])("Арбитр: %s, контрольная точка %s", async (_case, arbiter, hasCheckpoint, expected) => {
    await openStages(knownOf([plainStage("specify", { arbiter, hasCheckpoint })]));
    expect(marks()).toEqual(["1", "работает агент", ...expected]);
  });

  // Scenario: ui/factory-pipeline / Этапы с номерами и исполнителями
  test("Десять этапов: номера от 1 до 10 по порядку", async () => {
    await openStages(known("a", "b", "c", "d", "e", "f", "g", "h", "i", "j"));
    const numbers = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
    expect(textsOf(".stage-number")).toEqual(numbers);
  });

  // Scenario: ui/factory-pipeline / Конвейер на английском интерфейсе
  test("Название этапа совпадает со словом приложения: оно не переведено", async () => {
    await openStages(known("судья"), "en");
    expect(textsOf(".stage-name")).toEqual(["судья"]);
  });
});

describe("Этап в списке открывает окно этапа", () => {
  const stageButton = (stage: string, name = "bakery") =>
    settingsOf(name).getByRole("button", { name: stage });
  const windowLabel = () => screen.queryByRole("dialog")?.getAttribute("aria-label");

  // Scenario: ui/factory-pipeline / Окно этапа из списка этапов
  test("Конвейер из одного этапа: кнопка есть, окно открывается", async () => {
    const { user } = await openStages(known("specify"));
    await user.click(stageButton("specify"));
    expect(windowLabel()).toBe("Этап 1. specify");
  });

  // Scenario: ui/factory-pipeline / Окно этапа из списка этапов
  test("У двух фабрик есть этап с одним названием: открыто окно этапа той, где нажали", async () => {
    const news = about([bakery, known("deliver")], [weather, known("specify", "deliver")]);
    const { user } = openSettings(news);
    await user.click(line("bakery"));
    await user.click(line("weather"));
    await user.click(stageButton("deliver", "weather"));
    expect(windowLabel()).toBe("Этап 2. deliver");
  });

  // Scenario: ui/factory-pipeline / Окно этапа из списка этапов
  test("Список этапов свёрнут: кнопок этапов нет", () => {
    openSettings(about([bakery, known("specify")]));
    expect(
      settingsOf("bakery").queryByRole("button", { name: "specify", hidden: true }),
    ).toBeNull();
  });

  // Scenario: ui/factory-pipeline / Окно этапа из списка этапов
  test("Конвейер фабрики неизвестен: списка и кнопок нет", () => {
    openSettings(about([bakery, unknown({ reason: "noPipeline" })]));
    expect(document.querySelector(".stages")).toBeNull();
    expect(settingsOf("bakery").queryAllByRole("button", { name: /коммит|specify/ })).toEqual([]);
  });
});

describe("Проверка в списке", () => {
  const show = (described: Parameters<typeof check>[0], language?: string) =>
    openStages(knownOf([plainStage("implement", { checks: [check(described)] })]), language);

  // Scenario: ui/factory-pipeline / Проверки этапа в списке
  test("Судья, который только советует: обе пометки", async () => {
    await show({ kind: "judgement", isAdvisory: true });
    expect(checkTexts()).toEqual([["Все тесты проходят", "судья", "только советует"]]);
  });

  // Scenario: ui/factory-pipeline / Проверка без названия и проверка незнакомого вида
  test.each([
    ["judgement", ["проверка судьи build", "судья"]],
    ["command", ["проверка командой build"]],
    ["builtIn", ["встроенная проверка build"]],
    ["external", ["внешняя проверка build"]],
    ["separate", ["проверка отдельным исполнителем build"]],
    [null, ["build", "вид неизвестен: oracle"]],
  ] as const)("Проверка без названия вида %s", async (kind, expected) => {
    await show({ comment: null, kind, kindWord: "oracle", givenName: "build" });
    expect(checkTexts()).toEqual([expected]);
  });

  // Scenario: ui/factory-pipeline / Проверка без названия и проверка незнакомого вида
  test.each([
    ["external", ["внешняя проверка"]],
    [null, ["вид неизвестен: oracle"]],
  ] as const)(
    "Проверка вида %s без названия и без имени: назван только вид",
    async (kind, expected) => {
      await show({ comment: null, kind, kindWord: "oracle" });
      expect(checkTexts()).toEqual([expected]);
    },
  );

  // Scenario: ui/factory-pipeline / Проверки этапа в списке
  test("Знаки разметки в названии показаны как есть", async () => {
    await show({ comment: "Нет <b> & тегов" });
    expect(checkTexts()).toEqual([["Нет <b> & тегов"]]);
  });
});

describe("Этапы неизвестны", () => {
  const silent = { reason: "gitSilent" } as const;

  // Scenario: ui/factory-pipeline / Этапы неизвестны из-за формата
  test.each<[PipelineTrouble, string, string]>([
    [
      { reason: "noRepository", path: "/code/bakery" },
      "По пути /code/bakery нет хранилища Git.",
      "There is no Git repository at /code/bakery.",
    ],
    [
      { reason: "mainBranchUnknown" },
      "Клон фабрики bakery не знает основную ветку проекта.",
      "The clone of the factory bakery does not know the main branch of the project.",
    ],
    [
      { reason: "branchMissing", branch: "develop" },
      "Ветки develop нет в клоне фабрики bakery.",
      "The clone of the factory bakery has no branch develop.",
    ],
    [
      { reason: "noPipeline" },
      "В ветке для новых задач фабрики bakery нет конвейера.",
      "The branch for new tasks of the factory bakery has no pipeline.",
    ],
    [
      { reason: "brokenFile", file: ".gnomish/pipeline.yaml" },
      "Файл .gnomish/pipeline.yaml фабрики bakery записан с ошибкой.",
      "The file .gnomish/pipeline.yaml of the factory bakery contains an error.",
    ],
    [
      { reason: "unfamiliarFormat", version: "2" },
      "Конвейер фабрики bakery записан в незнакомом формате 2.",
      "The pipeline of the factory bakery is written in an unfamiliar format 2.",
    ],
    [
      { reason: "unnamedFormat" },
      "Конвейер фабрики bakery не называет номер формата.",
      "The pipeline of the factory bakery does not name its format number.",
    ],
    [
      { reason: "gitFailed", message: "" },
      "Git в клоне фабрики bakery завершился с ошибкой.",
      "Git in the clone of the factory bakery ended with an error.",
    ],
    [{ reason: "gitMissing" }, "Программа git не найдена.", "The program git is not found."],
    [
      silent,
      "Git в клоне фабрики bakery не ответил за 30 секунд.",
      "Git in the clone of the factory bakery did not answer in 30 seconds.",
    ],
  ])("Причина %j", (trouble, russian, english) => {
    const news = about([bakery, unknown(trouble)]);
    openSettings(news);
    expect(textsOf(".unknown-stages > p")).toEqual(["Этапы неизвестны", russian]);
    cleanup();
    localStorage.clear();
    openSettings({ ...news, language: "en" });
    expect(textsOf(".unknown-stages > p")).toEqual(["The stages are unknown", english]);
  });

  // Scenario: observation/pipeline-reading / Git завершился с ошибкой
  test("Сообщение Git стоит отдельной строкой", () => {
    openSettings(about([bakery, unknown({ reason: "gitFailed", message: "fatal: bad object" })]));
    expect(textsOf(".unknown-stages > p").at(-1)).toBe("fatal: bad object");
  });

  // Scenario: ui/factory-pipeline / Этапы одной фабрики неизвестны, другой известны
  test.each([
    [{ clones: ["/a", "/b"], clone: null }, "cloneNotChosen", "Для фабрики bakery не выбран клон."],
    [{ clones: [], clone: null }, "noClones", "У проекта bakery нет клонов."],
  ] as const)("Причина в клоне стоит один раз: %j", (clones, reason, text) => {
    const executable = { ...clones, clones: [...clones.clones], location: null };
    openSettings({
      ...about([bakery, unknown({ reason })]),
      details: factoryDetails([{ factory: bakery, executable }]),
    });
    expect(settingsOf("bakery").getByText("Этапы неизвестны")).toBeTruthy();
    expect(settingsOf("bakery").getAllByText(text)).toHaveLength(1);
  });
});
