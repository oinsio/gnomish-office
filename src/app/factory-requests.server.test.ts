import { writeFileSync } from "node:fs";
import { expect, onTestFinished, test } from "vitest";
import { createClockShift } from "../../tests/fixtures/clock-shift.ts";
import { readEvents } from "../../tests/fixtures/event-reader.ts";
import { type FakeExecutable, placeExecutable } from "../../tests/fixtures/fake-executable.ts";
import { createComputer, findFreePort, startOffice } from "../../tests/fixtures/office-process.ts";

const oneMinuteMs = 60_000;
const usualPath = "code/bakery/.gnomish/factory/gnomish";

/** Приложение на компьютере с проектом `bakery`, у которого два клона. Исполняемый файл лежит в первом. */
async function openOffice(prepare: (executable: FakeExecutable) => void = () => undefined) {
  const computer = createComputer([
    ".gnomish/projects/bakery/serve/default/",
    "code/bakery/",
    "code/runner/",
  ]);
  onTestFinished(computer.remove);
  const register = (...clones: string[]) => {
    const lines = clones.map((clone) => `  '${clone}': '${computer.at(`code/${clone}`)}'\n`);
    const file = computer.at(".gnomish/projects/bakery/project.yaml");
    writeFileSync(file, `clones:\n${lines.join("")}`);
  };
  register("bakery");
  const executable = placeExecutable(computer.at(usualPath));
  prepare(executable);
  const clock = createClockShift(computer.at("time-shift.txt"));
  const office = await startOffice(computer, await findFreePort(), clock.environment);
  onTestFinished(office.close);
  const factory = { home: computer.at(".gnomish"), project: "bakery", instanceName: "default" };
  const open = async () => {
    const events = await readEvents(office.address);
    onTestFinished(events.stop);
    await expect.poll(events.details).toBeDefined();
    return events;
  };
  const ask = async (address: string, wish: unknown) => {
    const response = await fetch(`${office.address}/api/${address}`, {
      method: "POST",
      headers: { origin: office.address, "content-type": "application/json" },
      body: JSON.stringify(wish),
    });
    return { status: response.status, answer: await response.text().then(parse) };
  };
  return { computer, office, clock, executable, factory, register, open, ask };
}

const parse = (text: string) => (text ? JSON.parse(text) : undefined);

// Scenario: observation/factory-executable / Клон не из проекта
test("Клон не из проекта: соседняя папка и пустая строка", async () => {
  const { computer, factory, ask, open } = await openOffice();
  const refused = { status: 200, answer: { outcome: "refused", reason: "foreignClone" } };
  for (const clone of [computer.at("code/runner"), computer.home, ""]) {
    expect(await ask("factory-clone", { factory, clone })).toEqual(refused);
  }
  const events = await open();
  expect(events.details()?.factories[0]?.executable.clone).toBe(computer.at("code/bakery"));
});

// Scenario: observation/factory-executable / Клон не из проекта
// Scenario: observation/awaiting-tasks / Человек просит обновить
test("Просьба о фабрике, которой нет среди найденных, получает отказ", async () => {
  const { computer, factory, ask } = await openOffice();
  const unknown = { ...factory, project: "../bakery" };
  const refused = { status: 200, answer: { outcome: "refused", reason: "unknownFactory" } };
  const clone = computer.at("code/bakery");
  expect(await ask("factory-clone", { factory: unknown, clone })).toEqual(refused);
  expect(await ask("factory-executable", { factory: unknown, path: "gnomish" })).toEqual(refused);
  const { answer } = await ask("awaiting-tasks", { factory: unknown });
  expect(answer).toEqual({ outcome: "refused" });
});

// Scenario: observation/factory-executable / Чужой сайт пытается поменять клон фабрики
test("Тело запроса не похоже на просьбу: отказ, а настройки прежние", async () => {
  const { computer, factory, ask, open } = await openOffice();
  const wrong = { status: 400, answer: undefined };
  expect(await ask("factory-clone", { factory })).toEqual(wrong);
  expect(await ask("factory-executable", { factory, path: 5 })).toEqual(wrong);
  expect(await ask("open-factory", { factory })).toEqual(wrong);
  expect(await ask("awaiting-tasks", { factory: "bakery" })).toEqual(wrong);
  const events = await open();
  expect(events.details()?.factories[0]?.executable.location?.path).toBe(computer.at(usualPath));
});

test("Клон поменяли при открытой странице: она узнаёт об этом раньше ответа", async () => {
  const { computer, factory, ask, open, register } = await openOffice();
  register("bakery", "runner");
  const events = await open();
  const clone = computer.at("code/runner");
  expect((await ask("factory-clone", { factory, clone })).answer).toEqual({ outcome: "changed" });
  await expect.poll(() => events.details()?.factories[0]?.executable.clone).toBe(clone);
});

// Scenario: observation/awaiting-tasks / Человек открыл другую фабрику
test("Страница называет открытую фабрику по номеру подключения", async () => {
  const { factory, ask, open } = await openOffice();
  const events = await open();
  const connection = events.connection();
  expect(connection).toBeTypeOf("string");
  expect((await ask("open-factory", { connection, factory })).status).toBe(200);
  expect((await ask("open-factory", { connection: "none", factory: null })).status).toBe(200);
});

// Scenario: observation/awaiting-tasks / Человек открыл другую фабрику
test("Человек открыл другую фабрику: прошла минута, и её исполняемый файл запущен снова", async () => {
  const { clock, executable, factory, ask, open } = await openOffice();
  const events = await open();
  await expect.poll(() => events.awaiting()?.[0]?.knowledge.state).toBe("known");
  clock.shiftBy(oneMinuteMs);
  await ask("open-factory", { connection: events.connection(), factory });
  await expect.poll(executable.runs).toHaveLength(2);
});

// Scenario: observation/awaiting-tasks / Открытых страниц нет
test("Открытых страниц нет: когда страницу открыли снова, исполняемый файл запущен сразу", async () => {
  const { executable, open } = await openOffice();
  const events = await open();
  const areRunsOver = () => executable.runs().map(({ isAlive }) => isAlive());
  await expect.poll(areRunsOver).toEqual([false]);
  events.stop();
  await open();
  await expect.poll(areRunsOver).toHaveLength(2);
});

// Scenario: observation/awaiting-tasks / Исполняемый файл одной фабрики молчит
test("Приложение завершают, пока исполняемый файл молчит: остановлены оба", async () => {
  const { office, executable, open } = await openOffice((silent) => silent.beSilent());
  await open();
  await expect.poll(() => executable.runs()[0]?.isAlive()).toBe(true);
  office.signal("SIGINT");
  expect(await office.finished).toBe(0);
  expect(office.stoppedInMs()).toBeLessThan(2000);
  expect(executable.runs()[0]?.isAlive()).toBe(false);
});
