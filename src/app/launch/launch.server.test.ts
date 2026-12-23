import { createServer, type RequestListener } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { networkInterfaces } from "node:os";
import { expect, onTestFinished, test } from "vitest";
import {
  type Computer,
  createComputer,
  findFreePort,
  runOffice,
  startOffice,
} from "../../../tests/fixtures/office-process.ts";

function newComputer(browserExitCode = 0) {
  const computer = createComputer([".gnomish/projects/bakery/serve/default/"], browserExitCode);
  onTestFinished(computer.remove);
  return computer;
}

function run(computer: Computer, port: number | string, keys: string[] = []) {
  const office = runOffice(computer, { port, keys });
  onTestFinished(office.close);
  return office;
}

const answers = async (address: string) => (await fetch(`${address}/api/health`)).status;

// Scenario: app/launch / Обычный запуск
// Scenario: app/launch / Человек задал другой порт
test("Обычный запуск", async () => {
  const computer = newComputer();
  const office = run(computer, await findFreePort());
  await office.waitForOutput(`Цех открыт: ${office.address}`);
  await expect.poll(computer.openedAddresses).toEqual([office.address]);
  expect(await answers(office.address)).toBe(200);
});

// Scenario: app/launch / Порт задан неверно
test("Порт задан неверно", async () => {
  const computer = newComputer();
  const office = run(computer, "abc");
  expect(await office.finished).toBe(1);
  expect(office.output()).toContain("GNOMISH_OFFICE_PORT должна быть целым числом от 1 до 65535");
  expect(computer.openedAddresses()).toEqual([]);
});

// Scenario: app/launch / Браузер не открылся
test("Браузер не открылся", async () => {
  const office = run(newComputer(1), await findFreePort());
  await office.waitForOutput(`Откройте адрес вручную: ${office.address}`);
  expect(await answers(office.address)).toBe(200);
});

// Scenario: app/launch / Агент запускает приложение без браузера
test("Агент запускает приложение без браузера", async () => {
  const computer = newComputer();
  const office = run(computer, await findFreePort(), ["--no-open"]);
  await office.waitForOutput(office.address);
  expect(await answers(office.address)).toBe(200);
  expect(computer.openedAddresses()).toEqual([]);
});

// Scenario: app/launch / Приложение уже запущено
test("Приложение уже запущено", async () => {
  const computer = newComputer();
  const port = await findFreePort();
  const first = await startOffice(computer, port);
  onTestFinished(first.close);
  const second = run(computer, port);
  expect(await second.finished).toBe(0);
  expect(second.output()).toContain(`Приложение уже запущено: ${first.address}`);
  expect(computer.openedAddresses()).toEqual([first.address]);
  expect(await answers(first.address)).toBe(200);
});

async function occupy(answer: RequestListener) {
  const server = createServer(answer);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  onTestFinished(() => void server.close());
  return (server.address() as { port: number }).port;
}

// Scenario: app/launch / Адрес занят другой программой
test.each<[string, RequestListener]>([
  ["отвечает обычной страницей", (_request, response) => response.end("<h1>Hello</h1>")],
  [
    "отвечает чужими данными",
    (_request, response) => response.end(JSON.stringify({ application: "bakery" })),
  ],
])("Адрес занят другой программой: %s", async (_case, answer) => {
  const port = await occupy(answer);
  const office = run(newComputer(), port);
  expect(await office.finished).toBe(1);
  expect(office.output()).toContain(`Порт ${port} занят другой программой`);
  expect(office.output()).toContain("GNOMISH_OFFICE_PORT");
  expect((await fetch(`http://127.0.0.1:${port}`)).status).toBe(200);
});

// Scenario: app/launch / Другая программа молчит
test("Другая программа молчит", async () => {
  const silent = createTcpServer(() => undefined);
  await new Promise<void>((done) => silent.listen(0, "127.0.0.1", done));
  onTestFinished(() => void silent.close());
  const { port } = silent.address() as { port: number };
  const startedAt = performance.now();
  const office = run(newComputer(), port);
  expect(await office.finished).toBe(1);
  expect(office.output()).toContain(`Порт ${port} занят другой программой`);
  expect(performance.now() - startedAt).toBeGreaterThan(2000);
});

// Scenario: app/launch / Завершение при открытой странице
test.each<NodeJS.Signals>(["SIGINT", "SIGTERM"])(
  "Завершение при открытой странице: %s",
  async (signal) => {
    const computer = newComputer();
    const port = await findFreePort();
    const office = await startOffice(computer, port);
    onTestFinished(office.close);
    const page = await fetch(`${office.address}/api/events`);
    const pageClosed = page.text().catch(() => "оборвалось");
    const signalledAt = performance.now();
    office.signal(signal);
    expect(await office.finished).toBe(0);
    expect(performance.now() - signalledAt).toBeLessThan(2000);
    await pageClosed;
    const next = await startOffice(computer, port);
    onTestFinished(next.close);
    expect(await answers(next.address)).toBe(200);
  },
);

// Scenario: app/launch / Подключение с другого устройства
test("Подключение с другого устройства", async () => {
  const office = await startOffice(newComputer(), await findFreePort());
  onTestFinished(office.close);
  const networkAddress = Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .find(({ family, internal }) => family === "IPv4" && !internal)?.address;
  // Без сети проверяем второй адрес этого компьютера. Его приложение тоже не должно слушать.
  const otherAddress = networkAddress ?? "[::1]";
  await expect(fetch(office.address.replace("127.0.0.1", otherAddress))).rejects.toThrow();
});
