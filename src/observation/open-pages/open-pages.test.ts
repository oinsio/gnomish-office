import { expect, test, vi } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { factoryDetails } from "../../../tests/fixtures/show-office.tsx";
import { createPages, type Page } from "./open-pages.ts";

const createPage = (changed: Partial<Page> = {}) => {
  const listener = {
    acceptList: vi.fn(),
    acceptDetails: vi.fn(),
    acceptAwaiting: vi.fn(),
    acceptPipelines: vi.fn(),
    acceptDocuments: vi.fn(),
    acceptLaws: vi.fn(),
    acceptTaskLaws: vi.fn(),
  };
  return {
    listener,
    openFactory: undefined,
    openTask: undefined,
    openStage: undefined,
    openLawSwitch: undefined,
    ...changed,
  };
};

const bakery = factory("bakery");
const running = factoryDetails([{ factory: bakery }]);
const pipelines = { factories: [], checkIntervalSeconds: 60, brokenSettingsFile: null };
const stopped = factoryDetails([
  { factory: bakery, report: { status: "stopped", writtenAt: "2026-01-15T12:00:00Z" } },
]);

// Scenario: observation/factory-status / Фабрику остановили при открытой странице
test("Фабрику остановили при открытой странице: прежнее состояние второй раз не приходит", () => {
  const pages = createPages();
  const page = createPage();
  pages.add(page);
  pages.details.publish(running);
  pages.details.publish(structuredClone(running));
  expect(page.listener.acceptDetails).toHaveBeenCalledTimes(1);
  pages.details.publish(stopped);
  expect(page.listener.acceptDetails).toHaveBeenLastCalledWith(stopped);
});

test.each([
  ["первая", 0],
  ["вторая", 1],
] as const)(
  "Открыли вторую страницу: %s получила сведения каждого вида один раз",
  (_page, index) => {
    const pages = createPages();
    const opened = [createPage(), createPage()] as const;
    pages.add(opened[0]);
    pages.details.publish(running);
    pages.awaiting.publish([]);
    pages.pipelines.publish(pipelines);
    pages.add(opened[1]);
    const { listener } = opened[index];
    expect(listener.acceptDetails).toHaveBeenCalledExactlyOnceWith(running);
    expect(listener.acceptAwaiting).toHaveBeenCalledExactlyOnceWith([]);
    expect(listener.acceptPipelines).toHaveBeenCalledExactlyOnceWith(pipelines);
  },
);

test("Закрыли последнюю страницу: новая не получает того, что могло устареть", () => {
  const pages = createPages();
  const [first, second, late] = [createPage(), createPage(), createPage()];
  pages.add(first);
  pages.details.publish(running);
  pages.awaiting.publish([]);
  pages.pipelines.publish(pipelines);
  pages.remove(first);
  expect(pages.hasNone()).toBe(true);
  pages.add(second);
  expect(second.listener.acceptDetails).not.toHaveBeenCalled();
  expect(second.listener.acceptAwaiting).not.toHaveBeenCalled();
  expect(second.listener.acceptPipelines).not.toHaveBeenCalled();
  pages.details.publish(running);
  pages.pipelines.publish(pipelines);
  pages.add(createPage());
  pages.remove(second);
  pages.add(late);
  expect(late.listener.acceptDetails).toHaveBeenCalledWith(running);
  expect(late.listener.acceptPipelines).toHaveBeenCalledWith(pipelines);
});

// Scenario: observation/awaiting-tasks / Человек открыл другую фабрику
test("Человек открыл другую фабрику: она открыта, пока её показывает хотя бы одна страница", () => {
  const pages = createPages();
  const [first, second] = [
    createPage({ openFactory: bakery }),
    createPage({ openFactory: bakery }),
  ];
  pages.add(first);
  pages.add(second);
  pages.remove(first);
  expect(pages.isOpenSomewhere(bakery)).toBe(true);
  expect(pages.isOpenSomewhere(factory("weather"))).toBe(false);
  pages.remove(second);
  expect(pages.isOpenSomewhere(bakery)).toBe(false);
});

// Scenario: observation/task-documents / Новая запись при открытой карточке
test("Открыты карточки на трёх страницах: одинаковая задача названа один раз", () => {
  const pages = createPages();
  const task = (taskId: string, project = "bakery") => ({ factory: factory(project), taskId });
  pages.add(createPage());
  pages.add(createPage({ openTask: task("170") }));
  pages.add(createPage({ openTask: task("170") }));
  pages.add(createPage({ openTask: task("170", "weather") }));
  pages.add(createPage({ openTask: task("171") }));
  expect(pages.openTasks()).toEqual([task("170"), task("170", "weather"), task("171")]);
});

// Scenario: observation/law-reading / Раздел развернули дважды
test("Одно окно этапа открыто на двух страницах: этап назван один раз", () => {
  const pages = createPages();
  const stage = { factory: bakery, stage: "implement", commit: "a".repeat(40), files: ["a.md"] };
  const [first, second] = [
    createPage({ openStage: stage }),
    createPage({ openStage: structuredClone(stage) }),
  ];
  pages.add(first);
  pages.add(second);
  expect(pages.openStages()).toEqual([stage]);
  pages.laws.publish([]);
  expect(first.listener.acceptLaws).toHaveBeenCalledExactlyOnceWith([]);
  expect(second.listener.acceptLaws).toHaveBeenCalledExactlyOnceWith([]);
});

// Scenario: observation/law-reading / Окно закрыто
test("Страница закрылась без сообщения о закрытии окна: её этапа больше нет", () => {
  const pages = createPages();
  const stage = { factory: bakery, stage: "implement", commit: "a".repeat(40), files: ["a.md"] };
  const page = createPage({ openStage: stage });
  pages.add(createPage());
  pages.add(page);
  pages.remove(page);
  expect(pages.openStages()).toEqual([]);
});

// Scenario: observation/law-reading / Раздел развернули дважды
test("Открыты окна разных этапов: каждое отличие называет свой этап", () => {
  const pages = createPages();
  const stage = { factory: bakery, stage: "implement", commit: "a".repeat(40), files: ["a.md"] };
  const others = [
    { ...stage, factory: factory("weather") },
    { ...stage, stage: "deliver" },
    { ...stage, commit: "b".repeat(40) },
    { ...stage, files: ["b.md"] },
  ];
  for (const openStage of [stage, ...others]) pages.add(createPage({ openStage }));
  expect(pages.openStages()).toEqual([stage, ...others]);
});
