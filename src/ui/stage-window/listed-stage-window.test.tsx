// @vitest-environment jsdom
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { factory, factoryList } from "../../../tests/fixtures/factory-lists.ts";
import { fold, inWindow, lawWith } from "../../../tests/fixtures/open-stage.tsx";
import { inWork } from "../../../tests/fixtures/open-workshop.tsx";
import {
  factoryDetails,
  knownPipeline,
  openSettings,
  pipelinesOf,
} from "../../../tests/fixtures/show-office.tsx";
import type { LawText } from "../../observation/law-contract.ts";
import type { Stage } from "../../workshop/pipeline.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const bakery = factory("bakery");
const nextCommit = "4cc20fcc00000000000000000000000000000000";
const known = (text: string, paths: string[] = []): LawText => ({ state: "known", text, paths });

const dialog = () => screen.queryByRole("dialog");
const stagesLine = () => screen.getByRole("button", { name: /коммит/ });
const stageButton = () => screen.getByRole("button", { name: "specify" });
const sections = () =>
  inWindow()
    .getAllByRole("heading", { level: 3 })
    .map(({ textContent }) => textContent);
/** Браузер сообщает о закрытии окна следующей задачей. */
const afterClosing = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)));

/** Страница настроек с фабрикой `bakery`, список этапов которой развёрнут и открыто окно `specify`. */
async function openListedStage(
  stage: Partial<Stage> = {},
  shown: Parameters<typeof openSettings>[0] = {},
) {
  const page = openSettings({
    details: factoryDetails([{ factory: bakery }]),
    pipelines: lawWith(stage),
    ...shown,
  });
  await page.user.click(stagesLine());
  await page.user.click(stageButton());
  return page;
}

describe("Окно этапа на странице настроек", () => {
  // Scenario: ui/stage-window / То же содержимое, что и в цехе
  test("Ссылка на файл в инструкции: файл открывается в окне, а «Назад» возвращает разделы", async () => {
    const laws = [
      {
        factory: bakery,
        stage: "specify",
        commit: "3bb10ebb00000000000000000000000000000000",
        texts: [{ file: "work.md", text: known("Прочитай `docs/a.md`", ["docs/a.md"]) }],
      },
    ];
    const readLawFile = async () => ({ isLaw: false, text: known("Готово") });
    const { user } = await openListedStage(
      { instructionsPath: "work.md" },
      { laws, requests: { readLawFile } },
    );
    await user.click(fold("Гном-работник"));
    await user.click(fold("Инструкция"));
    await user.click(await inWindow().findByRole("link", { name: "docs/a.md" }));
    expect(await inWindow().findByText("Готово")).toBeDefined();
    await user.click(fold("Назад"));
    expect(sections()).toEqual(["Гном-работник", "Контроль качества"]);
  });

  // Scenario: ui/stage-window / То же содержимое, что и в цехе
  test("Ветка для новых задач сдвинулась при открытом окне: строка о новом коммите и кнопка", async () => {
    const { update } = await openListedStage({ purpose: "Старая цель" });
    update({ pipelines: lawWith({ purpose: "Новая цель" }, nextCommit) });
    expect(inWindow().getByText("В ветке для новых задач появился новый коммит")).toBeDefined();
    expect(fold("Показать новый закон")).toBeDefined();
  });

  // Scenario: ui/stage-window / Три способа закрыть окно на странице настроек
  test("Человек ушёл со страницы настроек при открытом окне: окна нет и после возврата", async () => {
    await openListedStage();
    const visit = (path: string) =>
      act(() => {
        history.pushState(null, "", path);
        dispatchEvent(new PopStateEvent("popstate"));
      });
    visit("/");
    expect(dialog()).toBeNull();
    visit("/settings");
    expect(dialog()).toBeNull();
  });

  // Scenario: ui/stage-window / То же содержимое, что и в цехе
  test("Фабрику скрыли при открытом окне: окно остаётся, а после закрытия этапа в списке нет", async () => {
    const { user, update } = await openListedStage({ purpose: "Собрать" });
    update({ list: factoryList([]), details: factoryDetails([]), pipelines: pipelinesOf() });
    expect(dialog()?.getAttribute("aria-label")).toBe("Этап 1. specify");
    expect(sections()).toEqual(["Цель", "Гном-работник", "Контроль качества"]);
    await user.click(fold("Закрыть"));
    expect(dialog()).toBeNull();
    expect(screen.queryByRole("button", { name: "specify" })).toBeNull();
  });

  // Scenario: ui/stage-window / То же содержимое, что и в цехе
  test("Конвейер стал неизвестен при открытом окне: в окне последний известный закон", async () => {
    const { update } = await openListedStage({ purpose: "Собрать" });
    update({
      pipelines: pipelinesOf([bakery, { state: "unknown", trouble: { reason: "noPipeline" } }]),
    });
    expect(dialog()?.getAttribute("aria-label")).toBe("Этап 1. specify");
    expect(sections()).toEqual(["Цель", "Гном-работник", "Контроль качества"]);
  });
});

describe("Возврат выбора на этап в списке", () => {
  // Scenario: ui/stage-window / Выбор возвращается на этап в списке
  test("Окно этапа не открывали: список этапов выбор с клавиатуры не забирает", async () => {
    const { user } = openSettings({
      details: factoryDetails([{ factory: bakery }]),
      pipelines: lawWith({}),
    });
    expect(document.activeElement).toBe(document.body);
    await user.click(stagesLine());
    expect(document.activeElement).toBe(stagesLine());
  });

  // Scenario: ui/stage-window / Выбор возвращается на этап в списке
  test("Окно открыли мышью: выбор после закрытия стоит на кнопке этого этапа", async () => {
    const { user } = await openListedStage();
    within(dialog() as HTMLElement)
      .getByRole("button", { name: "Закрыть" })
      .focus();
    await user.keyboard("{Escape}");
    await afterClosing();
    expect(document.activeElement).toBe(stageButton());
  });

  // Scenario: ui/stage-window / Выбор возвращается на этап в списке
  test("Этапа больше нет в списке после закрытия: выбор стоит на строке об этапах", async () => {
    const { user, update } = await openListedStage();
    update({ pipelines: pipelinesOf([bakery, knownPipeline(["plan"])]) });
    await user.click(fold("Закрыть"));
    await afterClosing();
    expect(document.activeElement).toBe(stagesLine());
  });

  // Scenario: ui/stage-window / Задач в окне на странице настроек нет
  test("Приложение не узнаёт законы задач, и слов о них в окне нет", async () => {
    const showLawSwitch = vi.fn();
    await openListedStage(
      {},
      {
        details: factoryDetails([{ factory: bakery, ...inWork("170") }]),
        requests: { showLawSwitch },
      },
    );
    expect(showLawSwitch).not.toHaveBeenCalled();
    expect(inWindow().queryByRole("radiogroup")).toBeNull();
    expect(inWindow().queryByText("Узнаём законы задач")).toBeNull();
  });
});
