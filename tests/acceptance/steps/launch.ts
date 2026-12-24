import { createServer, type RequestListener } from "node:http";
import { createServer as createTcpServer, type Server } from "node:net";
import { expect } from "@playwright/test";
import type { Application } from "../application.ts";
import { Given, Then, When } from "../scenario-test.ts";

Given("приложение не запущено", async ({ application }) => {
  expect(await application.isAnswering()).toBe(false);
});

Given("порт {value} свободен", async ({ application }, port: string) => {
  const answer = fetch(`http://127.0.0.1:${application.port(port)}`);
  await expect(answer).rejects.toThrow();
});

Given("переменная {value} равна {value}", ({ application }, name: string, value: string) => {
  application.environment[name] = application.real(value);
});

Given("переменная {value} не задана", ({ application }, name: string) => {
  expect(application.environment[name]).toBeUndefined();
});

Given("система не может открыть браузер", ({ application }) => {
  application.environment.BROWSER_EXIT_CODE = "1";
});

Given("приложение работает", async ({ application }) => {
  await application.start();
});

Given("приложение работает по адресу {value}", async ({ application }, address: string) => {
  const office = await application.launch();
  await office.waitForOutput(application.real(address));
});

Given("язык системы {value}", ({ application }, language: string) => {
  application.environment.LC_ALL = `${language.replace("-", "_")}.UTF-8`;
});

/** Другая программа занимает порт до конца сценария. */
async function occupyPort(application: Application, port: string, program: Server) {
  await new Promise<void>((done) => program.listen(application.port(port), "127.0.0.1", done));
  application.cleanLater(() => program.close());
}

const greet: RequestListener = (_request, response) => response.end("<h1>Hello</h1>");

Given(
  "порт {value} занят программой, которая отвечает на запросы",
  async ({ application }, port: string) => {
    await occupyPort(application, port, createServer(greet));
  },
);

Given(
  "порт {value} занят программой, которая принимает подключения и не отвечает",
  async ({ application }, port: string) => {
    const keepSilent = () => undefined;
    await occupyPort(application, port, createTcpServer(keepSilent));
  },
);

When("человек запускает приложение", async ({ application }) => {
  await application.launch();
});

When("человек запускает приложение ещё раз", async ({ application }) => {
  await application.launch();
});

When("агент запускает приложение с ключом {value}", async ({ application }, key: string) => {
  await application.launch([key]);
});

When("человек нажимает Ctrl-C в терминале", async ({ application }) => {
  void application.stop("SIGINT");
});

When("приложение завершается", async ({ application }) => {
  await application.stop("SIGINT");
});

Then("терминал пишет {value}", async ({ application }, text: string) => {
  await application.lastLaunch().waitForOutput(application.real(text));
});

Then("приложение работает по адресу {value}", async ({ application }, address: string) => {
  const { port } = new URL(address);
  expect(await application.isAnswering(port)).toBe(true);
  await application.lastLaunch().waitForOutput(application.real(address));
});

Then("приложение не запускается", async ({ application }) => {
  await application.lastLaunch().finished;
  expect(await application.isAnswering()).toBe(false);
});

Then("команда завершается с признаком ошибки", async ({ application }) => {
  expect(await application.lastLaunch().finished).toBe(1);
});

Then("браузер открывает страницу приложения", async ({ application, computer, page }) => {
  await expect.poll(() => computer.openedAddresses().at(-1)).toBe(application.address());
  await page.goto(application.address());
  await expect(page.getByText("Gnomish Office", { exact: true })).toBeVisible();
});

Then("браузер не открывается", async ({ application, computer }) => {
  expect(await application.isAnswering()).toBe(true);
  expect(computer.openedAddresses()).toEqual([]);
});

Then(
  "терминал предлагает открыть адрес {value} вручную",
  async ({ application }, address: string) => {
    const advice = `Откройте адрес вручную: ${application.real(address)}`;
    await application.lastLaunch().waitForOutput(advice);
  },
);

Then("терминал сообщает, что приложение уже запущено", async ({ application }) => {
  await application.lastLaunch().waitForOutput("Приложение уже запущено");
});

Then("первое приложение продолжает работать", async ({ application }) => {
  expect(await application.lastLaunch().finished).toBe(0);
  expect(await application.isAnswering()).toBe(true);
});

Then(
  "терминал сообщает, что {value} должна быть целым числом от 1 до 65535, а сейчас равна {value}",
  async ({ application }, name: string, value: string) => {
    const message = `${name} должна быть целым числом от 1 до 65535, а сейчас равна ${value}.`;
    await application.lastLaunch().waitForOutput(message);
  },
);

Then(
  "терминал сообщает, что порт {value} занят другой программой",
  async ({ application }, port: string) => {
    const message = `Порт ${application.port(port)} занят другой программой`;
    await application.lastLaunch().waitForOutput(message);
  },
);

Then(
  "через {seconds} терминал сообщает, что порт {value} занят другой программой",
  async ({ application }, limitMs: number, port: string) => {
    const office = application.lastLaunch();
    await office.waitForOutput(`Порт ${application.port(port)} занят другой программой`);
    await office.finished;
    expect(office.lifetimeMs()).toBeGreaterThan(limitMs);
  },
);

Then(
  "терминал предлагает закрыть её или задать другой порт в {value}",
  async ({ application }, name: string) => {
    const advice = `Закройте её или задайте другой порт в ${name}`;
    await application.lastLaunch().waitForOutput(advice);
  },
);

Then("другая программа продолжает работать", async ({ application }) => {
  const answer = await fetch(application.address());
  expect(await answer.text()).toBe("<h1>Hello</h1>");
});

Then(
  "приложение завершается не позже чем через {seconds}",
  async ({ application }, limitMs: number) => {
    const office = application.lastLaunch();
    expect(await office.finished).toBe(0);
    expect(office.stoppedInMs()).toBeLessThan(limitMs);
  },
);

Then("новый запуск занимает адрес {value}", async ({ application }, address: string) => {
  const office = await application.launch(["--no-open"]);
  await office.waitForOutput(`Цех открыт: ${application.real(address)}`);
  expect(await application.isAnswering()).toBe(true);
});
