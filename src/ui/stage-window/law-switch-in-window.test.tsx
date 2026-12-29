// @vitest-environment jsdom
import { cleanup, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { fold, inWindow, lawWith, openStage } from "../../../tests/fixtures/open-stage.tsx";
import { inWork } from "../../../tests/fixtures/open-workshop.tsx";
import { plainStage } from "../../../tests/fixtures/plain-stage.ts";
import { awaitingOf, knownTasks } from "../../../tests/fixtures/show-office.tsx";
import type { LawStage, LawText } from "../../observation/law-contract.ts";
import type { TaskLaws } from "../../observation/task-law-contract.ts";
import type { Stage } from "../../workshop/pipeline.ts";
import type { OfficeRequests } from "../office-requests.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const current = "3bb10ebb00000000000000000000000000000000";
const next = "4cc20fcc00000000000000000000000000000000";
const previous = "b1a2c3d400000000000000000000000000000000";
const oldest = "c9d8e7f600000000000000000000000000000000";
const bakery = factory("bakery");

type ToldLaw = TaskLaws[number]["tasks"][number]["law"];
const goesBy = (commit: string): ToldLaw => ({ state: "known", commit });
/** Что приложение узнало о законах задач фабрики `bakery`. */
const lawsOf = (laws: Record<string, ToldLaw>): TaskLaws => [
  {
    factory: bakery,
    tasks: Object.entries(laws).map(([taskNumber, law]) => ({
      taskId: `github:anna/bakery#${taskNumber}`,
      law,
    })),
    commits: [
      { commit: previous, committedAt: "2026-01-10T10:00:00Z" },
      { commit: oldest, committedAt: "2026-01-05T10:00:00Z" },
    ],
  },
];

const stageFrom = (stage: Partial<Stage>, isSame = false): LawStage => ({
  state: "known",
  stage: plainStage("specify", stage),
  isSame,
});
const answerWith = (answer: Awaited<ReturnType<OfficeRequests["readLawStage"]>>) =>
  vi.fn<OfficeRequests["readLawStage"]>(async () => answer);

const rows = () =>
  within(inWindow().getByRole("radiogroup", { name: "Закон" }))
    .getAllByRole("radio")
    .map((found) => found.closest("label")?.textContent);
const row = (name: string) => inWindow().getByRole("radio", { name }) as HTMLInputElement;
const lawSwitch = () => inWindow().queryByRole("radiogroup");
const dialog = () => inWindow().getByRole("heading", { level: 2 }).closest("dialog");
const windowText = () => dialog()?.textContent;
/** Слова под переключателем. */
const notes = () =>
  [...(dialog()?.querySelectorAll(".law-switch-note") ?? [])].map(({ textContent }) => textContent);

/** Окно этапа `specify` в цехе, который ведёт эти задачи по этим законам. */
const openWithTasks = (
  laws: Record<string, ToldLaw>,
  shown: Parameters<typeof openStage>[2] = {},
  stage: Partial<Stage> = {},
) =>
  openStage(stage, "ru", {
    known: inWork(...Object.keys(laws)),
    taskLaws: lawsOf(laws),
    ...shown,
  });

// Scenario: observation/task-law / Задача вернулась в работу при открытом окне
test("Цех сообщает приложению об открытом переключателе и о его закрытии", async () => {
  const showLawSwitch = vi.fn();
  const { user } = await openWithTasks({}, { requests: { showLawSwitch } });
  expect(showLawSwitch.mock.calls).toEqual([[{ factory: bakery, taskId: null }]]);
  await user.keyboard("{Escape}");
  expect(showLawSwitch).toHaveBeenLastCalledWith(undefined);
});

// Scenario: ui/stage-window / Две задачи идут по прежнему закону
test("Строка называет слова, первые 7 знаков коммита и его день", async () => {
  await openWithTasks({ "170": goesBy(previous), "172": goesBy(current) });
  expect(rows()).toEqual([
    "Для новых задач. По нему идут задачи: 172коммит 3bb10eb от 15 янв. 2026 г.",
    "Задачи: 170коммит b1a2c3d от 10 янв. 2026 г.",
  ]);
  expect(row("Для новых задач. По нему идут задачи: 172").checked).toBe(true);
  expect(windowText()).not.toContain("Закон для новых задач");
});

// Scenario: ui/stage-window / Закон задачи вместо закона для новых задач
test("Человек дважды выбрал одну строку: закон читается один раз", async () => {
  const readLawStage = answerWith(stageFrom({ purpose: "Сделать по-старому" }));
  const { user } = await openWithTasks({ "170": goesBy(previous) }, { requests: { readLawStage } });
  await user.click(row("Задачи: 170"));
  await user.click(row("Задачи: 170"));
  expect(readLawStage.mock.calls).toEqual([
    [{ factory: bakery, commit: previous, stage: "specify", comparedTo: current }],
  ]);
  await user.click(fold("Цель"));
  expect(windowText()).toContain("Сделать по-старому");
});

// Scenario: ui/stage-window / Закон задачи вместо закона для новых задач
test("Пока закон задачи читается, на месте разделов стоит «Закон читается»", async () => {
  const readLawStage = vi.fn<OfficeRequests["readLawStage"]>(() => new Promise(() => undefined));
  const { user } = await openWithTasks(
    { "170": goesBy(previous) },
    { requests: { readLawStage } },
    { purpose: "Сделать по-новому" },
  );
  await user.click(row("Задачи: 170"));
  expect(windowText()).toContain("Закон читается");
  expect(inWindow().queryByRole("button", { name: "Цель" })).toBeNull();
});

// Scenario: ui/stage-window / Закон задачи вместо закона для новых задач
test.each([
  [
    "коммита больше нет в клоне",
    { state: "unknown", trouble: { reason: "commitMissing" } } as const,
    "Коммита b1a2c3d нет в клоне фабрики",
  ],
  [
    "Git отказал",
    { state: "unknown", trouble: { reason: "gitFailed", message: "fatal" } } as const,
    "Закон из коммита b1a2c3d прочитать не удалось",
  ],
  ["приложение не ответило", { outcome: "noAnswer" } as const, "Приложение не ответило"],
])(
  "Закон выбранной строки не прочитан, %s: причина стоит на месте разделов",
  async (_name, answer, words) => {
    const readLawStage = answerWith(answer as Awaited<ReturnType<OfficeRequests["readLawStage"]>>);
    const { user } = await openWithTasks(
      { "170": goesBy(previous) },
      { requests: { readLawStage } },
      { purpose: "Сделать по-новому" },
    );
    await user.click(row("Задачи: 170"));
    expect(windowText()).toContain(words);
    expect(inWindow().queryByRole("button", { name: "Цель" })).toBeNull();
    expect(rows()).toHaveLength(2);
  },
);

// Scenario: ui/stage-window / Закон задачи вместо закона для новых задач
test("Открыт файл по ссылке, человек выбирает другую строку: окно показывает разделы её закона", async () => {
  const text: LawText = { state: "known", text: "Прочитай `docs/a.md`", paths: ["docs/a.md"] };
  const laws = [
    { factory: bakery, stage: "specify", commit: current, texts: [{ file: "work.md", text }] },
  ];
  const readLawFile = async () => ({ isLaw: false, text: { ...text, text: "Готово", paths: [] } });
  const readLawStage = answerWith(stageFrom({ purpose: "Сделать по-старому" }));
  const { user } = await openWithTasks(
    { "170": goesBy(previous) },
    { laws, requests: { readLawFile, readLawStage } },
    { instructionsPath: "work.md" },
  );
  await user.click(fold("Гном-работник"));
  await user.click(fold("Инструкция"));
  await user.click(await inWindow().findByRole("link", { name: "docs/a.md" }));
  expect(await inWindow().findByText("Готово")).toBeDefined();
  await user.click(row("Задачи: 170"));
  expect(inWindow().queryByText("Готово")).toBeNull();
  expect(fold("Цель")).toBeDefined();
});

// Scenario: ui/stage-window / Сменился другой этап
test.each([
  [true, true],
  [false, false],
])("Папки этапа совпадают, %s: слова о том же этапе есть, %s", async (isSame, isTold) => {
  const readLawStage = answerWith(stageFrom({}, isSame));
  const { user } = await openWithTasks({ "170": goesBy(previous) }, { requests: { readLawStage } });
  expect(windowText()).not.toContain("Этот этап записан так же");
  await user.click(row("Задачи: 170"));
  expect(windowText()?.includes("Этот этап записан так же, как в законе для новых задач")).toBe(
    isTold,
  );
});

// Scenario: ui/stage-window / Этап добавили после взятия задачи
test("Этапа нет в выбранном законе: слова об этом вместо разделов, а строки на месте", async () => {
  const readLawStage = answerWith({ state: "known", stage: null, isSame: false });
  const { user } = await openWithTasks({ "170": goesBy(previous) }, { requests: { readLawStage } });
  await user.click(row("Задачи: 170"));
  expect(windowText()).toContain("В этом законе этапа specify нет");
  expect(inWindow().queryByRole("button", { name: "Гном-работник" })).toBeNull();
  expect(row("Задачи: 170").checked).toBe(true);
});

// Scenario: ui/stage-window / Задача выбранной строки ушла из работы
test("Из двух задач строки ушла одна: строка остаётся выбранной", async () => {
  const readLawStage = answerWith(stageFrom({}));
  const laws = { "170": goesBy(previous), "171": goesBy(previous) };
  const page = await openWithTasks(laws, { requests: { readLawStage } });
  await page.user.click(row("Задачи: 170, 171"));
  page.learn(inWork("170"));
  expect(row("Задачи: 170").checked).toBe(true);
});

// Scenario: ui/stage-window / Задача выбранной строки ушла из работы
test("Ушли все задачи выбранной строки: окно показывает закон для новых задач", async () => {
  const readLawStage = answerWith(stageFrom({ purpose: "Сделать по-старому" }));
  const page = await openWithTasks(
    { "170": goesBy(previous) },
    { requests: { readLawStage } },
    { purpose: "Сделать по-новому" },
  );
  await page.user.click(row("Задачи: 170"));
  page.learn(inWork());
  expect(lawSwitch()).toBeNull();
  expect(windowText()).toContain("Закон для новых задач");
  await page.user.click(fold("Цель"));
  expect(windowText()).toContain("Сделать по-новому");
});

// Scenario: ui/stage-window / Закон задачи вместо закона для новых задач
test("При выбранной строке задачи пришёл новый коммит конвейера: строка остаётся, первая называет новый", async () => {
  const readLawStage = answerWith(stageFrom({}));
  const page = await openWithTasks({ "170": goesBy(previous) }, { requests: { readLawStage } });
  await page.user.click(row("Задачи: 170"));
  page.update({ pipelines: lawWith({}, next) });
  expect(rows()).toEqual([
    "Для новых задачкоммит 4cc20fc от 15 янв. 2026 г.",
    "Задачи: 170коммит b1a2c3d от 10 янв. 2026 г.",
  ]);
  expect(row("Задачи: 170").checked).toBe(true);
  expect(windowText()).not.toContain("появился новый коммит");
  expect(readLawStage).toHaveBeenLastCalledWith({
    factory: bakery,
    commit: previous,
    stage: "specify",
    comparedTo: next,
  });
});

// Scenario: ui/stage-window / Все задачи идут по закону для новых задач
test("Все задачи идут по закону для новых задач: переключателя нет, строка о законе одна", async () => {
  await openWithTasks({ "170": goesBy(current) });
  expect(lawSwitch()).toBeNull();
  expect(windowText()).toContain("Закон для новых задач");
  expect(windowText()).not.toContain("Узнаём законы задач");
});

// Scenario: ui/stage-window / Git отвечает медленно на чтение коммитов закона
test("О задаче в работе приложение ещё не сказало: окно пишет, что узнаёт законы", async () => {
  await openStage({}, "ru", { known: inWork("170") });
  expect(windowText()).toContain("Узнаём законы задач");
});

// Scenario: ui/stage-window / Своя ждущая задача
test("Своих ждущих задач две, третья чужая: строки только о своих, по возрастанию номеров", async () => {
  const handed = (taskNumber: string) => ({
    taskId: `github:anna/bakery#${taskNumber}`,
    taskNumber,
    stage: "specify",
    stopReason: "infra" as const,
    handedAt: "2026-01-15T09:01:00Z",
  });
  await openStage({}, "ru", {
    awaiting: awaitingOf(knownTasks(3)),
    known: { handedTasks: [handed("156"), handed("155")] },
  });
  expect(notes()).toEqual([
    "Задача 155 ждёт человека. Когда она вернётся в работу, фабрика прочитает закон заново",
    "Задача 156 ждёт человека. Когда она вернётся в работу, фабрика прочитает закон заново",
  ]);
});

// Scenario: ui/stage-window / Закон задачи узнать не удалось
test("У одной задачи закон неизвестен, у другой прежний: переключатель есть, под ним слова о неизвестном", async () => {
  await openWithTasks({
    "170": { state: "unknown", reason: "baseIsTag" },
    "171": goesBy(previous),
  });
  expect(rows()).toEqual([
    "Для новых задачкоммит 3bb10eb от 15 янв. 2026 г.",
    "Задачи: 171коммит b1a2c3d от 10 янв. 2026 г.",
  ]);
  expect(windowText()).toContain("Закон задачи 170 узнать не удалось: базой задачи служит тег");
});

// Scenario: ui/stage-window / Переключатель на английском
test("На английском слова строк переведены, а номера задач и коммитов те же", async () => {
  await openStage({}, "en", {
    known: inWork("170"),
    taskLaws: lawsOf({ "170": goesBy(previous) }),
  });
  const group = within(inWindow().getByRole("radiogroup", { name: "Law" }));
  expect(group.getAllByRole("radio").map((found) => found.closest("label")?.textContent)).toEqual([
    expect.stringMatching(/^For new tasks.*3bb10eb/),
    expect.stringMatching(/^Tasks: 170.*b1a2c3d/),
  ]);
});

// Scenario: ui/stage-window / Задача выбранной строки ушла из работы
test("Задачи выбранной строки ушли, а строка другого коммита осталась: выбрана строка для новых задач", async () => {
  const readLawStage = answerWith(stageFrom({}));
  const laws = { "170": goesBy(previous), "171": goesBy(oldest) };
  const page = await openWithTasks(laws, { requests: { readLawStage } });
  await page.user.click(row("Задачи: 170"));
  page.learn(inWork("171"));
  expect(row("Для новых задач").checked).toBe(true);
  expect(row("Задачи: 171").checked).toBe(false);
});

// Scenario: ui/stage-window / Две задачи идут по прежнему закону
test("Задача вне конвейера названа в строке своего коммита, как остальные", async () => {
  const tasks = inWork("170", "171").tasksInProgress.map((task) =>
    task.taskNumber === "170" ? { ...task, stage: "legacy" } : task,
  );
  await openStage({}, "ru", {
    known: { tasksInProgress: tasks },
    taskLaws: lawsOf({ "170": goesBy(previous), "171": goesBy(previous) }),
  });
  expect(row("Задачи: 170, 171")).toBeDefined();
});

// Scenario: ui/stage-window / Задач в работе нет
test("Фабрика остановлена: переключателя и слов под ним нет, строка о законе одна", async () => {
  await openStage({}, "ru", {
    known: { report: { status: "stopped", writtenAt: "2026-01-15T09:00:00Z" } },
  });
  expect(lawSwitch()).toBeNull();
  expect(notes()).toEqual([]);
  expect(windowText()).toContain("Закон для новых задач");
});
