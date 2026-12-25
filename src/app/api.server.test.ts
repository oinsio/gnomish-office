import { mkdirSync } from "node:fs";
import { request } from "node:http";
import { expect, onTestFinished, test } from "vitest";
import { readEvents } from "../../tests/fixtures/event-reader.ts";
import { createComputer, findFreePort, startOffice } from "../../tests/fixtures/office-process.ts";

/** За 2 секунды изменение в папке должно дойти до страницы. Сами папки читаются раз в секунду. */
const freshness = { timeout: 2000 };

async function openOffice(paths: string[]) {
  const computer = createComputer(paths);
  onTestFinished(computer.remove);
  const port = await findFreePort();
  const office = await startOffice(computer, port);
  onTestFinished(office.close);
  const events = await readEvents(office.address);
  onTestFinished(events.stop);
  await expect.poll(events.last, freshness).toBeDefined();
  return { computer, port, office, events };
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
  ["POST", "/api/open-factory"],
  ["POST", "/api/factory-clone"],
  ["POST", "/api/factory-executable"],
  ["POST", "/api/awaiting-tasks"],
  ["POST", "/api/hidden"],
  ["DELETE", "/api/hidden"],
  ["POST", "/api/check-interval"],
] as const;

const json = { "content-type": "application/json" };
const refused = { status: 403, body: "" };

// Scenario: app/launch / Чужое имя указывает на этот компьютер
// Scenario: app/launch / Чужой сайт пытается добавить место поиска
// Scenario: observation/factory-executable / Чужой сайт пытается поменять исполняемый файл фабрики
// Scenario: observation/factory-executable / Чужой сайт пытается поменять клон фабрики
// Scenario: observation/hidden-factories / Скрывают фабрику, которой нет
// Scenario: observation/pipeline-reading / Негодный промежуток сверки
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

test("Папка фабрик по умолчанию может появиться позже", async () => {
  const { computer, events } = await openOffice([]);
  expect(events.last()?.searchPlaces[0]?.availability).toBe("notFound");
  mkdirSync(computer.at(".gnomish"));
  const availability = () => events.last()?.searchPlaces[0]?.availability;
  await expect.poll(availability, freshness).toBe("available");
});
