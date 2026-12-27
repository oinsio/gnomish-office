// @vitest-environment jsdom
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { annaHome, factory, factoryList } from "../../../tests/fixtures/factory-lists.ts";
import { createFakeScene } from "../../../tests/fixtures/fake-scene.ts";
import {
  awaitingOf,
  factoryDetails,
  knownPipeline,
  knownTasks,
  pipelinesOf,
  showOffice,
} from "../../../tests/fixtures/show-office.tsx";
import { workWith } from "../../../tests/fixtures/situations.ts";
import type { FactoryDetails } from "../../observation/contract.ts";

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const bakery = factory("bakery");
type Known = Partial<Omit<FactoryDetails["factories"][number], "executable">>;
type Shown = Omit<NonNullable<Parameters<typeof showOffice>[0]>, "details"> & { known?: Known };

const taskLines = () => {
  const list = screen.queryByRole("list", { name: "Задачи и гномы" });
  if (!list) return [];
  return within(list)
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);
};

/** Последние строки, когда никто из проверяющих не занят. */
const restingCheckers = (count: number) => [
  `Отдыхает котят: ${count}`,
  `Отдыхает судей: ${count}`,
  "Отдыхает арбитров: 1",
];

/** Открывает цех с этапами `specify` и `deliver`, если тест не назвал других. */
async function openWorkshop({ known = {}, ...shown }: Shown, workLimit = 10) {
  const query = new URLSearchParams({ home: annaHome, project: "bakery", instance: "default" });
  history.replaceState(null, "", `/workshop?${query}`);
  const scene = createFakeScene();
  const page = showOffice({
    list: factoryList([bakery]),
    pipelines: pipelinesOf([bakery, knownPipeline(["specify", "deliver"], workLimit)]),
    awaiting: awaitingOf(knownTasks(0)),
    scene: scene.access,
    details: factoryDetails([known]),
    ...shown,
  });
  await act(async () => undefined);
  return {
    ...page,
    scene,
    learn: (next: Known) => page.update({ details: factoryDetails([next]) }),
  };
}

const inWork = (...numbers: string[]) => ({
  tasksInProgress: numbers.map((taskNumber) => ({
    taskNumber,
    stage: "specify",
    attempt: 0,
    work: null,
  })),
});

// Scenario: scene/task-cubes / Список задач без сцены
test("В цехе нет ни одной задачи: только строки об отдыхающих", async () => {
  await openWorkshop({ known: { slotCount: 2 } });
  expect(taskLines()).toEqual(["Отдыхает гномов: 2", ...restingCheckers(2)]);
});

// Scenario: scene/task-cubes / Список задач без сцены
test("Номера 9, 10 и PROJ-7 идут как числа, а не из цифр последним", async () => {
  await openWorkshop({ known: inWork("PROJ-7", "10", "9") });
  expect(taskLines().map((line) => line?.split(":")[0])).toEqual([
    "Задача 9",
    "Задача 10",
    "Задача PROJ-7",
    "Отдыхает гномов",
    "Отдыхает котят",
    "Отдыхает судей",
    "Отдыхает арбитров",
  ]);
});

// Scenario: scene/task-cubes / Список задач без сцены
test("В названии этапа есть знаки <b>: оно показано как текст", async () => {
  const stage = "<b>сдача</b> & проверка";
  await openWorkshop({
    pipelines: pipelinesOf([bakery, knownPipeline([stage], 1)]),
    known: { tasksInProgress: [{ taskNumber: "170", stage, attempt: 0, work: null }] },
  });
  expect(taskLines()[0]).toBe(`Задача 170: участок 1. ${stage}, гном работает у верстака`);
});

// Scenario: scene/task-cubes / Верстаков на участке не хватает
test("Заняты и верстаки, и места на полу: у третьей задачи места нет", async () => {
  await openWorkshop({ known: inWork("170", "171", "172") }, 1);
  expect(taskLines()).toEqual([
    "Задача 170: участок 1. specify, гном работает у верстака",
    "Задача 171: участок 1. specify, гном работает на полу",
    "Задача 172: участок 1. specify, места на участке нет",
    "Отдыхает гномов: 0",
    ...restingCheckers(1),
  ]);
});

// Scenario: scene/task-cubes / Гном на полу ждёт проверки
test("Задаче не хватило места, и идут её проверки: сказано и о том и о другом", async () => {
  const work = workWith({
    progress: "verifying",
    checkers: [{ keeper: "judge", activity: "checking" }],
    lastOutcome: "cannotVerify",
  });
  const tasksInProgress = ["170", "171", "172"].map((taskNumber) => ({
    taskNumber,
    stage: "specify",
    attempt: 0,
    work,
  }));
  await openWorkshop({ known: { tasksInProgress } }, 1);
  const checks = "идут проверки, судья проверяет, последнюю проверку выполнить не удалось";
  expect(taskLines()).toEqual([
    `Задача 170: участок 1. specify, ${checks}`,
    `Задача 171: участок 1. specify, ${checks}`,
    `Задача 172: участок 1. specify, ${checks}, места на участке нет`,
    "Отдыхает гномов: 0",
    "Отдыхает котят: 1",
    "Отдыхает судей: 0",
    "Отдыхает арбитров: 1",
  ]);
});

const handed = (taskNumber: string, stage: string | null) => ({
  taskNumber,
  stage,
  stopReason: "infra" as const,
  handedAt: "2026-01-15T09:01:00Z",
});

// Scenario: workshop/task-positions / Своя и чужая задача ждут рядом
test("Своя задача: этап назван, только если его назвал журнал, а причина взята из списка", async () => {
  await openWorkshop({
    awaiting: awaitingOf(knownTasks(3)),
    known: { handedTasks: [handed("155", "deliver"), handed("156", null)] },
  });
  expect(taskLines()).toEqual([
    "Задача 155: ждёт человека, эскалация, остановлена на этапе deliver, рядом гном",
    "Задача 156: ждёт человека, эскалация, рядом гном",
    "Задача 157: ждёт человека, эскалация",
    "Отдыхает гномов: 0",
    ...restingCheckers(2),
  ]);
});

// Scenario: workshop/task-positions / Исполняемого файла нет
test("Список ещё не получен: ждёт только переданная при работающем приложении", async () => {
  await openWorkshop({
    awaiting: undefined,
    known: {
      slotCount: null,
      handedTasks: [
        handed("155", null),
        { ...handed("9", null), handedAt: "2026-01-15T08:59:59Z" },
      ],
    },
  });
  expect(taskLines()).toEqual([
    "Задача 155: ждёт человека, сбой, рядом гном",
    "Какие задачи ждут человека, неизвестно",
    "Сколько гномов отдыхает, неизвестно",
    ...restingCheckers(2),
  ]);
});

// Scenario: workshop/task-positions / Фабрику остановили при открытом цехе
test("Фабрику остановили: ни задач, ни строк о них, а сцена получает пустой цех", async () => {
  const { learn, scene } = await openWorkshop({ known: inWork("170") });
  expect(scene.stagings.at(-1)?.cubes).toHaveLength(1);
  learn({ ...inWork("170"), report: { status: "stopped", writtenAt: "2026-01-15T09:00:00Z" } });
  expect(taskLines()).toEqual([]);
  expect(scene.stagings.at(-1)).toBeNull();
});

// Scenario: scene/walking / Пришли те же сведения
test("Пришли те же сведения: сцена ничего не получает", async () => {
  const { learn, scene } = await openWorkshop({ known: inWork("170") });
  const before = scene.stagings.length;
  learn(inWork("170"));
  expect(scene.stagings).toHaveLength(before);
});

// Scenario: scene/task-cubes / Строка на английском
test("Две задачи вне конвейера и неизвестные задачи: строки видны поверх цеха", async () => {
  const lost = ["7", "8"].map((taskNumber) => ({
    taskNumber,
    stage: "lost",
    attempt: 0,
    work: null,
  }));
  const { learn } = await openWorkshop({ known: { tasksInProgress: lost } });
  const notices = () => screen.queryAllByText(/которого нет|в работе, неизвестно/);
  expect(notices().map(({ textContent }) => textContent)).toEqual([
    "Задача 7 на этапе lost, которого нет в конвейере",
    "Задача 8 на этапе lost, которого нет в конвейере",
  ]);
  learn({ tasksInProgress: null });
  expect(notices().map(({ textContent }) => textContent)).toEqual([
    "Какие задачи в работе, неизвестно",
  ]);
  expect(taskLines()).toEqual([]);
});
