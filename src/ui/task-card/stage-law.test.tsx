// @vitest-environment jsdom
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import {
  inCard,
  inWork,
  lineOf,
  openCard,
  openWorkshop,
} from "../../../tests/fixtures/open-workshop.tsx";
import { plainStage } from "../../../tests/fixtures/plain-stage.ts";
import { awaitingOf, knownTasks, pipelinesOf } from "../../../tests/fixtures/show-office.tsx";
import type { LawStage } from "../../observation/law-contract.ts";
import type { TaskLaws } from "../../observation/task-law-contract.ts";
import type { OfficeRequests } from "../office-requests.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const current = "3bb10ebb00000000000000000000000000000000";
const previous = "b1a2c3d400000000000000000000000000000000";
const bakery = factory("bakery");
const idOf = (taskNumber: string) => `github:anna/bakery#${taskNumber}`;

type ToldLaw = TaskLaws[number]["tasks"][number]["law"];
const goesBy = (commit: string): ToldLaw => ({ state: "known", commit });
const lawsOf = (laws: Record<string, ToldLaw>): TaskLaws => [
  {
    factory: bakery,
    tasks: Object.entries(laws).map(([taskNumber, law]) => ({ taskId: idOf(taskNumber), law })),
    commits: [
      { commit: current, committedAt: "2026-01-14T21:30:00Z" },
      { commit: previous, committedAt: "2026-01-10T10:00:00Z" },
    ],
  },
];
const handed = (taskNumber: string, stage: string | null) => ({
  taskId: idOf(taskNumber),
  taskNumber,
  stage,
  stopReason: "infra" as const,
  handedAt: "2026-01-15T09:01:00Z",
});
/** Цех, в котором задача 155 ждёт человека. Фабрика этого цеха остановила её на этом этапе. */
const waitingAt = (stage: string | null) => ({
  awaiting: awaitingOf(knownTasks(1)),
  known: { handedTasks: [handed("155", stage)] },
});

const dialogName = () => screen.queryByRole("dialog")?.getAttribute("aria-label");
const lawButton = () => inCard().queryByRole("button", { name: "Закон этапа" });
const inWindow = () => within(screen.getByRole("dialog"));
const rows = () =>
  inWindow()
    .queryAllByRole("radio")
    .map((row) => [row.getAttribute("aria-labelledby"), (row as HTMLInputElement).checked])
    .map(
      ([id, isChosen]) =>
        `${document.getElementById(String(id))?.textContent}${isChosen ? " ✓" : ""}`,
    );
const answerWith = (answer: LawStage) => vi.fn<OfficeRequests["readLawStage"]>(async () => answer);
const sameStage: LawStage = { state: "known", stage: plainStage("specify", {}), isSame: true };

async function openLawOf(taskNumber: string, shown: Parameters<typeof openWorkshop>[0]) {
  const page = await openWorkshop(shown);
  await page.user.click(lineOf(taskNumber));
  await page.user.click(inCard().getByRole("button", { name: "Закон этапа" }));
  return page;
}

describe("Кнопка «Закон этапа»", () => {
  // Scenario: ui/task-card / Из карточки к закону этапа
  test("Задача в работе на этапе конвейера: кнопка закрывает карточку и открывает окно её этапа", async () => {
    const { user } = await openCard();
    await user.click(inCard().getByRole("button", { name: "Закон этапа" }));
    expect(dialogName()).toBe("Этап 1. specify");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  // Scenario: ui/task-card / У задачи вне конвейера кнопки нет
  test("Этапа задачи в конвейере нет: кнопки нет", async () => {
    const [task] = inWork("170").tasksInProgress;
    await openCard({ known: { tasksInProgress: task ? [{ ...task, stage: "polish" }] : [] } });
    expect(lawButton()).toBeNull();
  });

  // Scenario: ui/task-card / Кнопка у ждущей задачи
  test.each([["своя, остановлена на этапе конвейера", waitingAt("deliver"), "Этап 2. deliver"]])(
    "Ждущая задача, %s: кнопка открывает окно этапа остановки",
    async (_name, shown, window) => {
      await openLawOf("155", shown);
      expect(dialogName()).toBe(window);
    },
  );

  // Scenario: ui/task-card / Кнопка у ждущей задачи
  test.each([
    ["своя, этап остановки неизвестен", waitingAt(null)],
    ["своя, этапа остановки в конвейере нет", waitingAt("polish")],
    ["чужая", { awaiting: awaitingOf(knownTasks(1)) }],
  ])("Ждущая задача, %s: кнопки нет", async (_name, shown) => {
    const { user } = await openWorkshop(shown);
    await user.click(lineOf("155"));
    expect(lawButton()).toBeNull();
  });

  // Scenario: ui/task-card / Из карточки к закону этапа
  test("Задача перешла на другой этап при открытой карточке: кнопка открывает окно нового этапа", async () => {
    const page = await openCard();
    const [task] = inWork("170").tasksInProgress;
    page.learn({ tasksInProgress: task ? [{ ...task, stage: "deliver" }] : [] });
    await page.user.click(inCard().getByRole("button", { name: "Закон этапа" }));
    expect(dialogName()).toBe("Этап 2. deliver");
  });
});

describe("Окно этапа из карточки задачи", () => {
  // Scenario: ui/stage-window / Окно открыто на законе задачи в работе
  test("Задача в работе идёт по прежнему закону: окно открыто на её строке и читает её закон", async () => {
    const readLawStage = answerWith(sameStage);
    const showLawSwitch = vi.fn();
    await openLawOf("170", {
      known: inWork("170"),
      taskLaws: lawsOf({ "170": goesBy(previous) }),
      requests: { readLawStage, showLawSwitch },
    });
    expect(rows()).toEqual(["Для новых задач", "Задачи: 170 ✓"]);
    expect(readLawStage).toHaveBeenCalledWith(expect.objectContaining({ commit: previous }));
    expect(showLawSwitch).toHaveBeenLastCalledWith({ factory: bakery, taskId: idOf("170") });
  });

  // Scenario: ui/stage-window / Окно открыто на законе задачи в работе
  test("Закон задачи стал известен после открытия окна: строка выбрана, как только он пришёл", async () => {
    const page = await openLawOf("170", {
      known: inWork("170"),
      requests: { readLawStage: answerWith(sameStage) },
    });
    expect(rows()).toEqual([]);
    page.update({ taskLaws: lawsOf({ "170": goesBy(previous) }) });
    expect(rows()).toEqual(["Для новых задач", "Задачи: 170 ✓"]);
  });

  // Scenario: ui/stage-window / Окно открыто на законе задачи в работе
  test("Человек вернулся к строке для новых задач: окно не выбирает строку задачи снова", async () => {
    const page = await openLawOf("170", {
      known: inWork("170"),
      taskLaws: lawsOf({ "170": goesBy(previous) }),
      requests: { readLawStage: answerWith(sameStage) },
    });
    await page.user.click(inWindow().getByRole("radio", { name: "Для новых задач" }));
    page.update({ taskLaws: lawsOf({ "170": goesBy(previous) }) });
    expect(rows()).toEqual(["Для новых задач ✓", "Задачи: 170"]);
  });

  // Scenario: ui/stage-window / Окно открыто на законе задачи в работе
  test("Задача из карточки идёт по закону для новых задач: переключателя нет", async () => {
    await openLawOf("170", { known: inWork("170"), taskLaws: lawsOf({ "170": goesBy(current) }) });
    expect(rows()).toEqual([]);
    expect(screen.getByRole("dialog").textContent).toContain("Закон для новых задач");
  });

  // Scenario: ui/stage-window / Окно открыто на законе задачи в работе
  test("Этапа нет в законе задачи: окно говорит об этом вместо разделов", async () => {
    const readLawStage = answerWith({ state: "known", stage: null, isSame: false });
    await openLawOf("170", {
      known: inWork("170"),
      taskLaws: lawsOf({ "170": goesBy(previous) }),
      requests: { readLawStage },
    });
    expect(screen.getByRole("dialog").textContent).toContain("В этом законе этапа specify нет");
  });

  // Scenario: ui/stage-window / Окно открыто на законе ждущей задачи
  test("Ждущая задача идёт по прежнему закону: её коммит стоит в переключателе и выбран", async () => {
    await openLawOf("155", {
      ...waitingAt("deliver"),
      taskLaws: lawsOf({ "155": goesBy(previous) }),
      requests: { readLawStage: answerWith(sameStage) },
    });
    expect(rows()).toEqual(["Для новых задач", "Ждёт человека: 155 ✓"]);
  });

  // Scenario: ui/stage-window / Окно открыто на законе ждущей задачи
  test("Коммит ждущей задачи равен коммиту конвейера: переключателя нет, а она названа одной строкой", async () => {
    await openLawOf("155", {
      ...waitingAt("deliver"),
      taskLaws: lawsOf({ "155": goesBy(current) }),
    });
    expect(rows()).toEqual([]);
    expect(screen.getByRole("dialog").textContent).toContain("Для новых задач. Ждёт человека: 155");
  });

  // Scenario: ui/stage-window / Окно открыто на законе ждущей задачи
  test("По коммиту ждущей задачи идёт задача в работе: обе названы в одной строке", async () => {
    await openLawOf("155", {
      awaiting: awaitingOf(knownTasks(1)),
      known: { ...inWork("170"), handedTasks: [handed("155", "deliver")] },
      taskLaws: lawsOf({ "170": goesBy(previous), "155": goesBy(previous) }),
      requests: { readLawStage: answerWith(sameStage) },
    });
    expect(rows()).toEqual(["Для новых задач", "Задачи: 170. Ждёт человека: 155 ✓"]);
  });

  // Scenario: ui/stage-window / Закон задачи из карточки неизвестен
  test("Закон задачи из карточки неизвестен: окно открыто на законе для новых задач и называет причину", async () => {
    await openLawOf("155", {
      ...waitingAt("deliver"),
      taskLaws: lawsOf({ "155": { state: "unknown", reason: "baseNotNamed" } }),
    });
    const text = screen.getByRole("dialog").textContent;
    expect(text).toContain(
      "Закон задачи 155 узнать не удалось: в документе задачи не названа база",
    );
    expect(text).toContain("Закон для новых задач");
  });
});

describe("Возврат из окна этапа в карточку", () => {
  // Scenario: ui/stage-window / Закрытие возвращает карточку
  test("Окно закрыли клавишей Escape: открыта карточка той же задачи, выбор на кнопке «Закон этапа»", async () => {
    const { user } = await openLawOf("170", { known: inWork("170") });
    await user.keyboard("{Escape}");
    expect(dialogName()).toBe("Задача 170");
    expect(document.activeElement).toBe(lawButton());
  });

  // Scenario: ui/stage-window / Закрытие возвращает карточку
  test("Карточку, в которую вернулись, закрыли: окон больше нет", async () => {
    const { user } = await openLawOf("170", { known: inWork("170") });
    await user.keyboard("{Escape}");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // Scenario: ui/stage-window / Закрытие возвращает карточку
  test("Задача ушла из цеха, пока окно открыто: открыта карточка с последними известными сведениями", async () => {
    const page = await openLawOf("170", { known: inWork("170") });
    page.learn(inWork());
    await page.user.keyboard("{Escape}");
    expect(dialogName()).toBe("Задача 170");
    expect(screen.getByRole("dialog").textContent).toContain("В работе");
  });

  // Scenario: ui/stage-window / Окно с участка карточку не открывает
  test("Окно открыто с участка: закрытие карточку не открывает", async () => {
    const { user } = await openWorkshop({ known: inWork("170") });
    await user.click(screen.getByRole("button", { name: "1. specify" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // Scenario: ui/task-card / Из карточки к закону этапа
  test("Карточку открыли обычным путём: выбор с клавиатуры кнопка «Закон этапа» не забирает", async () => {
    await openCard();
    expect(document.activeElement).not.toBe(lawButton());
  });
});

// Scenario: ui/stage-window / Закрытие возвращает карточку
test("В окне из карточки открыт файл по ссылке, нажата Escape: открыта карточка", async () => {
  const text = { state: "known" as const, text: "Прочитай `docs/a.md`", paths: ["docs/a.md"] };
  const laws = [
    { factory: bakery, stage: "specify", commit: current, texts: [{ file: "work.md", text }] },
  ];
  const readLawFile = async () => ({ isLaw: false, text: { ...text, text: "Готово", paths: [] } });
  const stage = plainStage("specify", { instructionsPath: "work.md" });
  const pipeline = { stages: [stage, plainStage("deliver", {})] };
  const knowledge = {
    state: "known" as const,
    pipeline,
    workLimit: 10,
    commit: current,
    committedAt: "2026-01-14T21:30:00Z",
  };
  const { user } = await openLawOf("170", {
    known: inWork("170"),
    pipelines: pipelinesOf([bakery, knowledge]),
    laws,
    requests: { readLawFile },
  });
  await user.click(inWindow().getByRole("button", { name: "Гном-работник" }));
  await user.click(inWindow().getByRole("button", { name: "Инструкция" }));
  await user.click(await inWindow().findByRole("link", { name: "docs/a.md" }));
  expect(await inWindow().findByText("Готово")).toBeDefined();
  await user.keyboard("{Escape}");
  expect(dialogName()).toBe("Задача 170");
});

// Scenario: ui/stage-window / Закрытие возвращает карточку
test("Человек вышел из цеха при открытом окне из карточки: нет ни окна, ни карточки", async () => {
  await openLawOf("170", { known: inWork("170") });
  history.replaceState(null, "", "/");
  await act(async () => void dispatchEvent(new PopStateEvent("popstate")));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("button", { name: "Выйти из цеха" })).toBeNull();
});
