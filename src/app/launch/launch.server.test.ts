import { createServer, type RequestListener } from "node:http";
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

async function occupy(answer: RequestListener) {
  const server = createServer(answer);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  onTestFinished(() => void server.close());
  return (server.address() as { port: number }).port;
}

// Scenario: app/launch / Адрес занят другой программой
test.each<[string, RequestListener]>([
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

// Scenario: app/launch / Завершение при открытой странице
test.each<NodeJS.Signals>(["SIGTERM"])(
  "Завершение при открытой странице: сигнал %s",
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
