// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { annaHome, factory, factoryList } from "../../../tests/fixtures/factory-lists.ts";
import { createFakeScene } from "../../../tests/fixtures/fake-scene.ts";
import {
  heading,
  knownPipeline,
  pipelinesOf,
  showOffice,
} from "../../../tests/fixtures/show-office.tsx";
import type { PipelineTrouble } from "../../observation/pipeline-contract.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

const bakery = factory("bakery");
const weather = factory("weather");
const both = {
  list: factoryList([bakery, weather]),
  pipelines: pipelinesOf(
    [bakery, knownPipeline(["specify", "deliver"])],
    [weather, knownPipeline(["draft"])],
  ),
};
const noGraphics = { ...createFakeScene().access, canDraw: () => false };
const graphicsText =
  "Браузер не может показать трёхмерную графику. Включите в нём аппаратное ускорение или откройте цех в другом браузере";

const entry = () => screen.getByRole<HTMLButtonElement>("button", { name: "Войти в цех" });
const exit = () => screen.getByRole("button", { name: "Выйти из цеха" });
const obstacle = () => document.querySelector(".workshop-obstacle")?.textContent;
const stations = async () =>
  Array.from(
    (await screen.findByRole("list", { name: "Участки" })).children,
    ({ textContent }) => textContent,
  );

const openAddress = (query: Record<string, string>) =>
  history.replaceState(null, "", `/workshop?${new URLSearchParams(query)}`);
const addressOf = ({ home, project, instanceName }: typeof bakery) => ({
  home,
  project,
  instance: instanceName,
});

describe("Вход и выход", () => {
  // Scenario: ui/workshop-entry / Человек входит в цех
  test("Человек входит в цех: адрес называет папку, проект и экземпляр", async () => {
    const { user } = showOffice({ ...both, list: factoryList([bakery]) });
    await user.click(entry());
    expect(Object.fromEntries(new URLSearchParams(location.search))).toEqual(addressOf(bakery));
    expect(location.pathname).toBe("/workshop");
    expect(await stations()).toEqual(["1. specify", "2. deliver"]);
  });

  // Scenario: ui/workshop-entry / Цех открыли по адресу
  test("Папка фабрик в адресе содержит пробел и кириллицу", async () => {
    const odd = factory("weather", "ночная смена", "/Users/anna/Мои фабрики/.gnomish");
    openAddress(addressOf(odd));
    showOffice({
      list: factoryList([bakery, odd]),
      pipelines: pipelinesOf([odd, knownPipeline(["draft"])]),
    });
    expect(await stations()).toEqual(["1. draft"]);
    expect(heading()).toBe("weather · ночная смена");
  });

  // Scenario: ui/workshop-entry / Цех открыли по адресу
  test("В адресе нет имени экземпляра: такой фабрики нет", () => {
    openAddress({ home: annaHome, project: "weather" });
    showOffice(both);
    expect(obstacle()).toContain("Такой фабрики нет среди найденных");
  });

  // Scenario: ui/workshop-entry / Фабрики из адреса нет
  test("Фабрика из адреса скрыта: такой фабрики нет", () => {
    openAddress(addressOf(weather));
    showOffice({
      ...both,
      list: factoryList([bakery], {
        hidden: [{ kind: "factory", home: annaHome, project: "weather", instanceName: "default" }],
      }),
    });
    expect(obstacle()).toContain("Такой фабрики нет среди найденных");
  });

  // Scenario: ui/workshop-entry / Фабрики из адреса нет
  test("Пока список фабрик не получен, об отсутствии фабрики не сказано", () => {
    openAddress(addressOf(weather));
    showOffice({ ...both, list: undefined });
    expect(obstacle()).toBeUndefined();
    expect(exit()).toBeTruthy();
  });

  // Scenario: ui/workshop-entry / Человек выходит из цеха
  test("Человек дважды быстро нажал «Выйти из цеха»: открыта главная страница", async () => {
    const { user } = showOffice({ ...both, list: factoryList([bakery]) });
    await user.click(entry());
    await user.dblClick(exit());
    await waitFor(() => expect(location.pathname).toBe("/"));
    expect(heading()).toBe("bakery");
    expect(entry().disabled).toBe(false);
  });

  // Scenario: ui/workshop-entry / Человек выходит из цеха
  test("Человек вошёл, вышел и нажал «Вперёд» в браузере: открыт цех той же фабрики", async () => {
    const { user } = showOffice({ ...both, list: factoryList([bakery]) });
    await user.click(entry());
    await user.click(exit());
    await waitFor(() => expect(location.pathname).toBe("/"));
    history.forward();
    expect(await stations()).toEqual(["1. specify", "2. deliver"]);
  });

  // Scenario: ui/workshop-entry / Человек выходит из цеха
  test("После выхода сцена закрыта", async () => {
    const scene = createFakeScene();
    const { user } = showOffice({
      ...both,
      list: factoryList([bakery]),
      scene: scene.access,
    });
    await user.click(entry());
    await stations();
    expect(scene.openCount()).toBe(1);
    await user.keyboard("{Escape}");
    expect(scene.openCount()).toBe(0);
  });

  // Scenario: ui/workshop-entry / Человек выходит из цеха
  test("Человек вышел раньше, чем модели загрузились: сцена закрыта, как только открылась", async () => {
    const { access, openCount } = createFakeScene();
    const models = Promise.withResolvers<void>();
    const open: typeof access.open = (opening) => models.promise.then(() => access.open(opening));
    const { user } = showOffice({
      ...both,
      list: factoryList([bakery]),
      scene: { ...access, open },
    });
    await user.click(entry());
    expect(screen.getByText("Расставляем верстаки")).toBeTruthy();
    await user.click(exit());
    models.resolve();
    await waitFor(() => expect(location.pathname).toBe("/"));
    expect(openCount()).toBe(0);
  });

  // Scenario: ui/workshop-entry / Цех открыли по адресу
  test("Приложение узнаёт, что открыта фабрика из адреса", () => {
    const showFactory = vi.fn();
    openAddress(addressOf(weather));
    showOffice({ ...both, requests: { showFactory } });
    expect(showFactory).toHaveBeenLastCalledWith(weather);
  });
});

describe("Вход недоступен", () => {
  const reading = pipelinesOf([bakery, { state: "notYet" }]);

  // Scenario: ui/workshop-entry / Этапы ещё читаются
  test("Конвейер читается, и браузер не умеет рисовать: названа графика", () => {
    showOffice({ pipelines: reading, scene: noGraphics });
    expect(entry().disabled).toBe(true);
    expect(obstacle()).toBe(graphicsText);
  });

  // Scenario: ui/workshop-entry / Этапы ещё читаются
  test("Приложение ещё ничего не прислало о конвейерах", () => {
    showOffice({ pipelines: undefined });
    expect(entry().disabled).toBe(true);
    expect(obstacle()).toBe("Узнаём этапы");
  });

  // Scenario: ui/workshop-entry / Этапы фабрики неизвестны
  test.each<[PipelineTrouble, string]>([
    [{ reason: "noClones" }, "У проекта bakery нет клонов."],
    [{ reason: "cloneNotChosen" }, "Для фабрики bakery не выбран клон."],
    [{ reason: "noRepository", path: "/code/b" }, "По пути /code/b нет хранилища Git."],
    [{ reason: "mainBranchUnknown" }, "Клон фабрики bakery не знает основную ветку проекта."],
    [{ reason: "branchMissing", branch: "dev" }, "Ветки dev нет в клоне фабрики bakery."],
    [{ reason: "noPipeline" }, "В ветке для новых задач фабрики bakery нет конвейера."],
    [{ reason: "brokenFile", file: "a.yaml" }, "Файл a.yaml фабрики bakery записан с ошибкой."],
    [
      { reason: "unfamiliarFormat", version: "2" },
      "Конвейер фабрики bakery записан в незнакомом формате 2.",
    ],
    [{ reason: "unnamedFormat" }, "Конвейер фабрики bakery не называет номер формата."],
    [{ reason: "gitFailed", message: "fatal" }, "Git в клоне фабрики bakery завершился с ошибкой."],
    [{ reason: "gitMissing" }, "Программа git не найдена."],
    [{ reason: "gitSilent" }, "Git в клоне фабрики bakery не ответил за 30 секунд."],
  ])("Рядом с кнопкой та же причина, что в настройках: %o", (trouble, text) => {
    showOffice({ pipelines: pipelinesOf([bakery, { state: "unknown", trouble }]) });
    expect(entry().disabled).toBe(true);
    expect(obstacle()).toBe(`В цех пока не войти${text}Открыть настройки`);
  });
});

// Scenario: scene/workshop-hall / Файл модели не пришёл
test("Файл модели не пришёл: вместо сцены сказано об этом", async () => {
  openAddress(addressOf(bakery));
  const open = () => Promise.reject(new Error("404"));
  showOffice({ ...both, scene: { canDraw: () => true, open } });
  expect((await screen.findByRole("alert")).textContent).toBe("Не удалось загрузить модели цеха");
  expect(screen.queryByRole("region", { name: "Описание цеха" })).toBeNull();
  expect(screen.queryByText("Расставляем верстаки")).toBeNull();
  expect(exit()).toBeTruthy();
});

// Scenario: scene/workshop-hall / В конвейер добавили этап
test("Перестройка: новый план приходит сцене, а то же самое сведение ничего не меняет", async () => {
  const scene = createFakeScene();
  openAddress(addressOf(bakery));
  const shown = { ...both, scene: scene.access };
  const { update } = showOffice(shown);
  await stations();
  const before = scene.orders.length;
  update({ pipelines: pipelinesOf([bakery, knownPipeline(["specify", "deliver"])]) });
  expect(scene.orders).toHaveLength(before);
  update({ pipelines: pipelinesOf([bakery, knownPipeline(["specify", "review", "deliver"])]) });
  expect(await stations()).toEqual(["1. specify", "2. review", "3. deliver"]);
  expect(scene.orders.at(-1)?.plan.stations.map(({ name }) => name)).toEqual([
    "specify",
    "review",
    "deliver",
  ]);
});
