import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { readEvents } from "../../tests/fixtures/event-reader.ts";
import { createComputer, findFreePort, startOffice } from "../../tests/fixtures/office-process.ts";

/** Изменение видно на открытой странице не позже чем через 2 секунды. */
const freshness = { timeout: 2000 };

async function openOffice(
  prepare: (computer: ReturnType<typeof createComputer>) => void = () => undefined,
) {
  const computer = createComputer([
    ".gnomish/projects/bakery/serve/default/",
    ".gnomish/projects/new-shop/project.yaml",
    "work/projects/weather/serve/default/",
  ]);
  onTestFinished(computer.remove);
  prepare(computer);
  const office = await startOffice(computer, await findFreePort());
  onTestFinished(office.close);
  const open = async () => {
    const events = await readEvents(office.address);
    onTestFinished(events.stop);
    await expect.poll(events.last).toBeDefined();
    return events;
  };
  const ask = async (method: string, wish: unknown, address = "hidden") => {
    const response = await fetch(`${office.address}/api/${address}`, {
      method,
      headers: { origin: office.address, "content-type": "application/json" },
      body: JSON.stringify(wish),
    });
    const text = await response.text();
    return { status: response.status, answer: text ? JSON.parse(text) : undefined };
  };
  return {
    computer,
    open,
    ask,
    file: computer.at(".gnomish-office/hidden.json"),
    bakery: {
      kind: "factory",
      home: computer.at(".gnomish"),
      project: "bakery",
      instanceName: "default",
    },
    newShop: { kind: "project", home: computer.at(".gnomish"), project: "new-shop" },
  };
}

const accepted = { status: 200, answer: { outcome: "accepted" } };

// Scenario: observation/hidden-factories / Скрытие видно на другой странице
test("Скрыли незапускавшийся проект при двух открытых страницах", async () => {
  const { ask, newShop, open } = await openOffice();
  const pages = await Promise.all([open(), open()]);
  const projects = () =>
    pages.map((page) => page.last()?.neverStartedProjects.map(({ project }) => project));
  await expect.poll(projects).toEqual([["new-shop"], ["new-shop"]]);
  expect(await ask("POST", newShop)).toEqual(accepted);
  await expect.poll(projects, freshness).toEqual([[], []]);
});

// Scenario: observation/hidden-factories / Скрытая фабрика исчезла с диска
test("Место скрытой фабрики убрали и добавили снова: она остаётся скрытой", async () => {
  const { ask, computer, open } = await openOffice();
  const work = computer.at("work");
  const events = await open();
  const homes = () => events.last()?.searchPlaces.map(({ home }) => home);
  const weather = { kind: "factory", home: work, project: "weather", instanceName: "default" };
  await ask("POST", { path: work }, "search-places");
  await expect.poll(homes).toHaveLength(2);
  expect(await ask("POST", weather)).toEqual(accepted);
  await ask("DELETE", { path: work }, "search-places");
  await expect.poll(homes).toHaveLength(1);
  await ask("POST", { path: work }, "search-places");
  await expect.poll(homes).toHaveLength(2);
  expect(events.last()?.hidden).toEqual([weather]);
  expect(events.last()?.factories.map(({ project }) => project)).toEqual(["bakery"]);
});

// Scenario: observation/hidden-factories / Приложение запустили заново
test("До первого скрытия файла со скрытым нет", async () => {
  const { ask, bakery, file, open } = await openOffice();
  expect((await open()).last()?.hidden).toEqual([]);
  expect(existsSync(file)).toBe(false);
  await ask("POST", bakery);
  expect(JSON.parse(readFileSync(file, "utf8")).factories).toHaveLength(1);
});

// Scenario: observation/hidden-factories / Скрывают фабрику, которой нет
test("Просьба не похожа на скрытие: отказ, скрытое прежнее", async () => {
  const { ask, bakery, open } = await openOffice();
  const wrong = { status: 400, answer: undefined };
  expect(await ask("POST", { ...bakery, project: undefined })).toEqual(wrong);
  expect(await ask("POST", "bakery")).toEqual(wrong);
  expect(await ask("DELETE", { ...bakery, kind: "place" })).toEqual(wrong);
  expect((await open()).last()?.hidden).toEqual([]);
});

// Scenario: observation/hidden-factories / Скрытие не удалось записать
test("Возврат не удалось записать: фабрика остаётся скрытой", async () => {
  const { ask, bakery, file, open } = await openOffice();
  await ask("POST", bakery);
  chmodSync(dirname(file), 0o500);
  onTestFinished(() => chmodSync(dirname(file), 0o700));
  expect((await ask("DELETE", bakery)).answer).toEqual({ outcome: "notSaved", file });
  expect((await open()).last()?.hidden).toEqual([bakery]);
});

// Scenario: observation/hidden-factories / Файл со скрытым испорчен
test("Возврат при испорченном файле: файл назван, а содержимое прежнее", async () => {
  const { ask, bakery, file, open } = await openOffice(({ at }) => {
    mkdirSync(at(".gnomish-office"));
    writeFileSync(at(".gnomish-office/hidden.json"), "{");
  });
  expect((await ask("DELETE", bakery)).answer).toEqual({ outcome: "fileBroken", file });
  expect((await open()).last()).toMatchObject({ hidden: [], brokenHiddenFile: file });
  expect(readFileSync(file, "utf8")).toBe("{");
});
