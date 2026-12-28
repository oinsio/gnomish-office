// @vitest-environment jsdom
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { annaHome, factory, factoryList } from "../../../tests/fixtures/factory-lists.ts";
import {
  card,
  inCard,
  inWork,
  lineOf,
  openWorkshop,
} from "../../../tests/fixtures/open-workshop.tsx";
import { awaitingOf, knownPipeline, pipelinesOf } from "../../../tests/fixtures/show-office.tsx";
import { workWith } from "../../../tests/fixtures/situations.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const cardTitle = () => screen.queryByRole("dialog")?.getAttribute("aria-label");
const taskButtons = () =>
  screen.queryAllByRole("button", { name: /^(Задача|Отдыхает)/ }).map((row) => row.textContent);

describe("Строка задачи открывает карточку", () => {
  // Scenario: scene/cube-choice / Карточка с клавиатуры
  test("Задач в цехе нет: кнопок задач нет", async () => {
    await openWorkshop({ known: { slotCount: 1 } });
    expect(screen.getByText("Отдыхает гномов: 1")).toBeTruthy();
    expect(taskButtons()).toEqual([]);
  });

  // Scenario: scene/cube-choice / Строки обходятся по порядку
  test("Строка об отдыхающих кнопкой не стала", async () => {
    await openWorkshop({ known: { ...inWork("170"), slotCount: 2 } });
    expect(screen.getByText("Отдыхает гномов: 1")).toBeTruthy();
    expect(taskButtons()).toEqual(["Задача 170: участок 1. specify, гном работает у верстака"]);
  });

  // Scenario: scene/cube-choice / Карточка задачи вне конвейера
  test("Задаче не хватило места на участке: её строка открывает карточку", async () => {
    const { user } = await openWorkshop({ known: inWork("170", "171", "172") }, 1);
    expect(lineOf("172").textContent).toContain("места на участке нет");
    await user.click(lineOf("172"));
    expect(cardTitle()).toBe("Задача 172");
  });
});

const isOpen = () => card() !== null;
const shownLines = () =>
  inCard()
    .queryAllByRole("paragraph")
    .map((line) => line.textContent);

/** Открывает цех с задачей 170 на этапе `specify` и её карточку. */
async function openCard(shown: Parameters<typeof openWorkshop>[0] = { known: inWork("170") }) {
  const page = await openWorkshop(shown);
  await page.user.click(lineOf("170"));
  return page;
}

describe("Сцена и карточка", () => {
  // Scenario: scene/cube-choice / Щелчок по кубу открывает карточку
  test("Сцена сообщила о щелчке по кубу: карточка открыта, и сцена об этом знает", async () => {
    const { scene } = await openWorkshop({ known: inWork("170") });
    act(() => scene.clickCube("170"));
    expect(cardTitle()).toBe("Задача 170");
    expect(scene.cards).toEqual([false, true]);
  });

  // Scenario: scene/cube-choice / Обводка под указателем
  test("Выбор с клавиатуры встал на строку задачи и ушёл: сцена знает о нём", async () => {
    const { scene } = await openWorkshop({ known: inWork("170") });
    act(() => lineOf("170").focus());
    act(() => lineOf("170").blur());
    expect(scene.focused).toEqual(["170", undefined]);
  });
});

describe("Окно карточки", () => {
  // Scenario: ui/task-card / Три способа закрыть карточку
  test("Клавиша Esc нажата дважды: карточки нет, а цех открыт", async () => {
    const { user } = await openCard();
    await user.keyboard("{Escape}{Escape}");
    expect(isOpen()).toBe(false);
    expect(location.pathname).toBe("/workshop");
  });

  // Scenario: ui/task-card / Три способа закрыть карточку
  test("Клавишу Esc держат нажатой: карточки нет, а цех открыт", async () => {
    const { user } = await openCard();
    await user.keyboard("{Escape>30}");
    expect(isOpen()).toBe(false);
    expect(location.pathname).toBe("/workshop");
  });

  // Scenario: ui/task-card / Три способа закрыть карточку
  test("Нажата другая клавиша: карточка открыта", async () => {
    const { user } = await openCard();
    await user.keyboard("a");
    expect(isOpen()).toBe(true);
  });

  // Scenario: ui/task-card / Три способа закрыть карточку
  test("Щелчок внутри окна по тексту: карточка открыта", async () => {
    const { user } = await openCard();
    await user.click(inCard().getByText("В работе"));
    expect(isOpen()).toBe(true);
  });

  // Scenario: ui/task-card / Карточка открывается поверх зала
  test("Человек открыл цех другой фабрики по адресу: карточки нет", async () => {
    const [bakery, weather] = [factory("bakery"), factory("weather")];
    await openCard({
      known: inWork("170"),
      list: factoryList([bakery, weather]),
      pipelines: pipelinesOf(
        [bakery, knownPipeline(["specify"])],
        [weather, knownPipeline(["specify"])],
      ),
    });
    const query = new URLSearchParams({ home: annaHome, project: "weather", instance: "default" });
    history.pushState(null, "", `/workshop?${query}`);
    await act(async () => void dispatchEvent(new PopStateEvent("popstate")));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("weather");
    expect(isOpen()).toBe(false);
  });
});

describe("Что карточка показывает сразу", () => {
  // Scenario: ui/task-card / Карточка задачи в работе
  test("Попытка 0 показана нулём", async () => {
    await openCard();
    expect(shownLines()).toEqual([
      "В работе",
      "Этап: 1. specify",
      "Попытка: 0",
      "Сейчас: гном работает у верстака",
    ]);
  });

  // Scenario: ui/task-card / Карточка задачи в работе
  test("Арбитр выбирает", async () => {
    const work = workWith({ progress: "deciding" });
    const task = {
      taskId: "github:anna/bakery#170",
      taskNumber: "170",
      stage: "specify",
      attempt: 0,
    };
    await openCard({ known: { tasksInProgress: [{ ...task, work }] } });
    expect(shownLines().at(-1)).toBe("Сейчас: арбитр выбирает");
  });

  // Scenario: ui/task-card / Карточка задачи в работе
  test("Задаче не хватило места на участке: слова те же, что в её строке", async () => {
    const { user } = await openWorkshop({ known: inWork("170", "171", "172") }, 1);
    await user.click(lineOf("172"));
    expect(shownLines().at(-1)).toBe("Сейчас: места на участке нет");
  });
});

describe("Ссылка на трекер", () => {
  // Scenario: ui/task-card / Название из документа задачи и ссылка
  test("Идентификатор знаком: ссылка ведёт на страницу задачи в новой вкладке", async () => {
    await openCard();
    const link = inCard().getByRole("link", { name: "Открыть в трекере" });
    expect(link.getAttribute("href")).toBe("https://github.com/anna/bakery/issues/170");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  // Scenario: ui/task-card / Ссылку построить нельзя
  test("Идентификатор незнаком: вместо ссылки стоят слова", async () => {
    const task = {
      taskId: "jira#170",
      taskNumber: "170",
      stage: "specify",
      attempt: 0,
      work: null,
    };
    await openCard({ known: { tasksInProgress: [task] } });
    expect(shownLines()).toContain("Ссылки на трекер нет: вид идентификатора задачи незнаком");
    expect(inCard().queryByRole("link")).toBeNull();
  });
});

// Scenario: ui/task-card / Задача вне конвейера
test("Задача вне конвейера: попытка названа, а хода этапа нет", async () => {
  const task = {
    taskId: "github:anna/bakery#170",
    taskNumber: "170",
    stage: "polish",
    attempt: 2,
    work: null,
  };
  await openCard({ known: { tasksInProgress: [task] } });
  expect(shownLines()).toEqual([
    "В работе",
    "Этап: polish, которого нет в конвейере",
    "Попытка: 2",
  ]);
});

describe("Карточка ждущей задачи", () => {
  type Reason = "escalation" | "infra" | null;
  const waiting = (stopReason: Reason, title = "Починить тест") =>
    awaitingOf({
      state: "known",
      list: {
        tasks: [{ taskId: "github:anna/bakery#170", taskNumber: "170", title, stopReason }],
        mayBeIncomplete: false,
      },
      receivedAt: "2026-01-15T09:05:00Z",
    });
  const handed = (stage: string | null) => ({
    handedTasks: [
      {
        taskId: "github:anna/bakery#170",
        taskNumber: "170",
        stage,
        stopReason: null,
        handedAt: "2026-01-14T21:30:00Z",
      },
    ],
  });

  // Scenario: ui/task-card / Своя ждущая задача
  test.each([
    ["Журнал не назвал этап", null, []],
    ["Этапа нет в конвейере", "polish", ["Остановлена на этапе: polish"]],
    ["Этап есть в конвейере", "deliver", ["Остановлена на этапе: 2. deliver"]],
  ])("%s", async (_case, stage, stageLines) => {
    await openCard({ awaiting: waiting("infra"), known: handed(stage) });
    expect(shownLines()).toEqual([
      "Починить тест",
      "Ждёт человека: сбой",
      ...stageLines,
      "Ждёт с 2026-01-15 02:30",
    ]);
  });

  // Scenario: ui/task-card / Своя ждущая задача
  test("Задачу передали, а списка ждущих ещё нет: названия нет, остальное показано", async () => {
    const [task] = handed("deliver").handedTasks.map((written) => ({
      ...written,
      stopReason: "infra" as const,
      handedAt: "2026-01-15T09:01:00Z",
    }));
    await openCard({ awaiting: undefined, known: { handedTasks: task ? [task] : [] } });
    expect(shownLines()).toEqual([
      "Ждёт человека: сбой",
      "Остановлена на этапе: 2. deliver",
      "Ждёт с 2026-01-15 14:01",
    ]);
  });

  // Scenario: ui/task-card / Чужая ждущая задача
  test("Какие задачи в работе, неизвестно: ждущая задача показана как чужая", async () => {
    const known = { ...handed("deliver"), tasksInProgress: null };
    await openCard({ awaiting: waiting("infra"), known });
    expect(shownLines()).toEqual(["Починить тест", "Ждёт человека: сбой"]);
  });

  // Scenario: ui/task-card / Чужая ждущая задача
  test("Причина неизвестна: двоеточия и причины нет", async () => {
    await openCard({ awaiting: waiting(null) });
    expect(shownLines()).toEqual(["Починить тест", "Ждёт человека"]);
  });

  // Scenario: ui/task-card / Название из списка задач в ожидании
  test("Названия нет нигде: показан только номер", async () => {
    await openCard();
    expect(inCard().getByRole("heading", { level: 2 }).textContent).toBe("Задача 170");
    expect(inCard().queryByText("Починить тест")).toBeNull();
  });
});

describe("Открытая карточка обновляется", () => {
  // Scenario: ui/task-card / Задача перешла на другой этап при открытой карточке
  test("Началась новая попытка: карточка показывает её номер", async () => {
    const { learn } = await openCard();
    learn({
      tasksInProgress: [
        {
          taskId: "github:anna/bakery#170",
          taskNumber: "170",
          stage: "deliver",
          attempt: 3,
          work: null,
        },
      ],
    });
    expect(shownLines()).toContain("Попытка: 3");
    expect(shownLines()).toContain("Этап: 2. deliver");
  });

  // Scenario: ui/task-card / Задача ушла из цеха при открытой карточке
  test("Фабрику остановили: карточка осталась с последними сведениями", async () => {
    const { learn } = await openCard();
    learn({
      tasksInProgress: [
        {
          taskId: "github:anna/bakery#170",
          taskNumber: "170",
          stage: "deliver",
          attempt: 3,
          work: null,
        },
      ],
    });
    const before = shownLines();
    learn({ ...inWork("170"), report: { status: "stopped", writtenAt: "2026-01-15T09:00:00Z" } });
    expect(screen.queryByRole("button", { name: /^Задача 170/ })).toBeNull();
    expect(shownLines()).toEqual(before);
  });

  // Scenario: ui/task-card / Задача ушла из цеха при открытой карточке
  test("Ушедшая задача вернулась: карточка снова показывает сведения зала", async () => {
    const { learn } = await openCard();
    learn({ tasksInProgress: [] });
    const [task] = inWork("170").tasksInProgress;
    learn({ tasksInProgress: task ? [{ ...task, attempt: 4 }] : [] });
    expect(shownLines()).toContain("Попытка: 4");
  });

  // Scenario: ui/task-card / Задача ушла из цеха при открытой карточке
  test("Задачу 170 закрыли и открыли 171: сведения о 170 в новую карточку не попали", async () => {
    const { user } = await openCard({ known: { ...inWork("170", "171"), slotCount: 2 } });
    await user.click(inCard().getByRole("button", { name: "Закрыть" }));
    await user.click(lineOf("171"));
    expect(card()?.getAttribute("aria-label")).toBe("Задача 171");
  });

  // Scenario: ui/task-card / Выбор возвращается на строку задачи
  test("Строки больше нет: выбор с клавиатуры стоит на зале", async () => {
    const { learn, user } = await openCard();
    learn({ tasksInProgress: [] });
    await user.click(inCard().getByRole("button", { name: "Закрыть" }));
    expect(document.activeElement?.className).toBe("workshop-hall");
  });
});
