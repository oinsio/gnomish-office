import { lstatSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { readEvents } from "../../tests/fixtures/event-reader.ts";
import {
  type Computer,
  createComputer,
  findFreePort,
  startOffice,
} from "../../tests/fixtures/office-process.ts";

async function openOffice(paths: string[]) {
  const computer = createComputer(paths);
  onTestFinished(computer.remove);
  return { computer, ...(await openOfficeOn(computer)) };
}

async function openOfficeOn(computer: Computer) {
  const port = await findFreePort();
  const office = await startOffice(computer, port);
  onTestFinished(office.close);
  const events = await readEvents(office.address);
  onTestFinished(events.stop);
  await expect.poll(events.last).toBeDefined();
  return { port, office, events };
}

async function changePlace(address: string, method: "POST" | "DELETE", path: string) {
  const response = await fetch(`${address}/api/search-places`, {
    method,
    headers: { origin: address, "content-type": "application/json" },
    body: JSON.stringify({ path }),
  });
  return response.json();
}

/** Запрос с любыми заголовками. `fetch` не даёт подменить `Host`. */
function send(port: number, method: string, path: string, headers: Record<string, string>) {
  const { promise, resolve, reject } = Promise.withResolvers<{ status: number; body: string }>();
  const sent = request({ host: "127.0.0.1", port, method, path, headers }, (response) => {
    let body = "";
    response.on("data", (chunk) => {
      body += chunk;
    });
    response.on("end", () => resolve({ status: response.statusCode ?? 0, body }));
  });
  sent.on("error", reject);
  sent.end(method === "GET" ? undefined : JSON.stringify({ path: "~/work" }));
  return promise;
}

const addresses = [
  ["GET", "/"],
  ["GET", "/settings"],
  ["GET", "/api/health"],
  ["GET", "/api/events"],
  ["GET", "/api/folders"],
  ["POST", "/api/search-places"],
  ["DELETE", "/api/search-places"],
] as const;

const json = { "content-type": "application/json" };
const refused = { status: 403, body: "" };

// Scenario: app/launch / Чужое имя указывает на этот компьютер
// Scenario: app/launch / Чужой сайт пытается добавить место поиска
test("Каждый адрес отказывает чужим запросам", async () => {
  const { computer, port, events } = await openOffice([".gnomish/", "work/projects/"]);
  const host = `127.0.0.1:${port}`;
  const own = `http://${host}`;
  const foreignHeaders = [
    { ...json, host: `evil.example.com:${port}`, origin: `http://evil.example.com:${port}` },
    { ...json, host: `127.0.0.1:${port + 1}`, origin: own },
    { ...json, host, origin: "https://example.com" },
    { ...json, host, origin: own, "sec-fetch-site": "cross-site", "sec-fetch-mode": "no-cors" },
  ];
  const answers = await Promise.all(
    addresses.flatMap(([method, path]) =>
      foreignHeaders.map((headers) => send(port, method, path, headers)),
    ),
  );
  expect(answers).toEqual(answers.map(() => refused));
  expect(events.homes()).toEqual([computer.at(".gnomish")]);
});

// Scenario: app/launch / Чужой сайт пытается добавить место поиска
test.each([
  ["без Origin", () => json],
  [
    "с типом содержимого обычной формы",
    (port: number) => ({ "content-type": "text/plain", origin: `http://127.0.0.1:${port}` }),
  ],
])("Чужой сайт пытается добавить место поиска: запрос %s", async (_case, headersOn) => {
  const { computer, port, events } = await openOffice([".gnomish/", "work/projects/"]);
  const headers = { host: `127.0.0.1:${port}`, ...headersOn(port) };
  expect(await send(port, "POST", "/api/search-places", headers)).toEqual(refused);
  expect(events.homes()).toEqual([computer.at(".gnomish")]);
});

test("Страница открывается по ссылке с другого сайта", async () => {
  const { port } = await openOffice([".gnomish/"]);
  const headers = {
    host: `localhost:${port}`,
    "sec-fetch-site": "cross-site",
    "sec-fetch-mode": "navigate",
  };
  expect((await send(port, "GET", "/", headers)).status).toBe(200);
});

test("Испорченная просьба о месте поиска получает отказ", async () => {
  const { office } = await openOffice([".gnomish/"]);
  const response = await fetch(`${office.address}/api/search-places`, {
    method: "POST",
    headers: { origin: office.address, ...json },
    body: "{",
  });
  expect(response.status).toBe(400);
});

test("Неизвестный адрес", async () => {
  const { office } = await openOffice([".gnomish/"]);
  expect((await fetch(`${office.address}/api/none`)).status).toBe(404);
  expect((await fetch(`${office.address}/../package.json`)).status).toBe(404);
});

// Scenario: observation/factory-discovery / Фабрика исчезла при открытой странице
test("Фабрика исчезла при открытой странице", async () => {
  const { computer, events } = await openOffice([
    ".gnomish/projects/bakery/serve/default/",
    ".gnomish/projects/weather/serve/default/",
  ]);
  expect(events.projects()).toEqual(["bakery", "weather"]);
  rmSync(computer.at(".gnomish/projects/weather"), { recursive: true });
  await expect.poll(events.projects, { timeout: 2000 }).toEqual(["bakery"]);
});

// Scenario: observation/search-places / Место по умолчанию нельзя убрать
test("Место по умолчанию нельзя убрать", async () => {
  const { computer, office, events } = await openOffice([".gnomish/"]);
  const home = computer.at(".gnomish");
  expect(await changePlace(office.address, "DELETE", home)).toEqual({
    outcome: "refused",
    reason: "defaultPlace",
  });
  expect(events.homes()).toEqual([home]);
});

/** Опись папки: каждый путь с временем изменения и содержимым. */
function describeFolder(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .sort()
    .map((name) => {
      const path = join(folder, name);
      const entry = lstatSync(path);
      return `${name} ${entry.mtimeMs} ${entry.isFile() ? readFileSync(path, "utf8") : ""}`;
    });
}

// Scenario: observation/search-places / Человек убирает место
// Scenario: observation/factory-discovery / Поиск ничего не меняет
test("Человек убирает место, а папки фабрик остаются прежними", async () => {
  const { computer, office, events } = await openOffice([
    ".gnomish/projects/bakery/project.yaml",
    ".gnomish/projects/bakery/serve/default/snapshot.json",
    ".gnomish/projects/new-shop/project.yaml",
    "work/projects/weather/serve/default/snapshot.json",
  ]);
  const homes = [computer.at(".gnomish"), computer.at("work")];
  const before = homes.map(describeFolder);
  await changePlace(office.address, "POST", computer.at("work"));
  await expect.poll(events.projects).toEqual(["bakery", "weather"]);
  await fetch(`${office.address}/api/folders?path=${computer.at("work")}`);
  expect(await changePlace(office.address, "DELETE", computer.at("work"))).toEqual({
    outcome: "changed",
  });
  await expect.poll(events.projects).toEqual(["bakery"]);
  expect(homes.map(describeFolder)).toEqual(before);
});

// Scenario: observation/search-places / Новый запуск
test("Новый запуск", async () => {
  const { computer, office } = await openOffice([".gnomish/", "work/projects/"]);
  await changePlace(office.address, "POST", "~/work");
  await office.close();
  const { events } = await openOfficeOn(computer);
  expect(events.homes()).toEqual([computer.at(".gnomish"), computer.at("work")]);
});

test("Папка фабрик по умолчанию может появиться позже", async () => {
  const { computer, events } = await openOffice([]);
  expect(events.last()?.searchPlaces[0]?.availability).toBe("notFound");
  mkdirSync(computer.at(".gnomish"));
  await expect.poll(() => events.last()?.searchPlaces[0]?.availability).toBe("available");
});
