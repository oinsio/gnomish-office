import { execFileSync, spawn } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, onTestFinished, test } from "vitest";
import { type Computer, createComputer, findFreePort } from "../fixtures/office-process.ts";

const launchLimit = 300_000;
let computer: Computer;
let repository: string;

// Копия берёт последний коммит, так же как GitHub.
beforeAll(() => {
  computer = createComputer([".gnomish/projects/bakery/serve/default/", "Documents/"]);
  repository = computer.at("repository");
  execFileSync("git", ["clone", "--quiet", resolve("."), repository]);
});
afterAll(() => computer.remove());

/** Набирает команду в папке `Documents` временного компьютера. */
function type(command: string, keys: string[], port: number) {
  const child = spawn(command, keys, {
    cwd: computer.at("Documents"),
    env: { ...computer.environment, GNOMISH_OFFICE_PORT: String(port) },
    // Команда `npx` запускает приложение отдельным процессом, поэтому завершаем всю группу.
    detached: true,
  });
  let output = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (chunk) => {
      output += chunk;
    });
  }
  const finished = new Promise<number | null>((done) => child.on("exit", done));
  const stop = async () => {
    // Программу, которую завершил сигнал, узнают по signalCode, а exitCode у неё пустой.
    const isRunning = child.exitCode === null && child.signalCode === null;
    if (isRunning && child.pid) process.kill(-child.pid, "SIGTERM");
    await finished;
  };
  onTestFinished(stop);
  return { output: () => output, finished, stop };
}

const launch = (port: number) =>
  type("npx", ["--yes", `git+file://${repository}`, "--no-open"], port);

// Scenario: app/run-from-github / Первый запуск из GitHub
// Scenario: app/run-from-github / Ключ при запуске из GitHub
// Scenario: app/run-from-github / Вышла новая версия
test("Первый запуск из GitHub, а потом новая версия", async () => {
  const port = await findFreePort();
  const address = `http://127.0.0.1:${port}`;
  const first = launch(port);
  await expect.poll(first.output, { timeout: launchLimit }).toContain(`Цех открыт: ${address}`);

  const page = await (await fetch(address)).text();
  const files = [...page.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map(([, path]) => path);
  expect(files).toHaveLength(2);
  const answers = await Promise.all(files.map((path) => fetch(address + path)));
  expect(answers.map(({ status }) => status)).toEqual([200, 200]);
  expect(readdirSync(computer.at("Documents"))).toEqual([]);
  expect(computer.openedAddresses()).toEqual([]);
  await first.stop();

  const texts = join(repository, "src/ui/locales/ru.json");
  writeFileSync(texts, readFileSync(texts, "utf8").replace("Цех открыт", "Новый цех открыт"));
  const author = ["-c", "user.name=test", "-c", "user.email=test@example.com"];
  execFileSync("git", [...author, "commit", "--quiet", "-am", "Новая версия"], { cwd: repository });
  const second = launch(port);
  await expect.poll(second.output, { timeout: launchLimit }).toContain("Новый цех открыт");
});

// Scenario: app/run-from-github / Старая версия Node.js
test("Старая версия Node.js", async () => {
  const program = join(repository, "bin/gnomish-office.js");
  const office = type("npx", ["--yes", "node@24", program], await findFreePort());
  expect(await office.finished).toBe(1);
  expect(office.output()).toMatch(/Нужен Node\.js 26 или новее, а сейчас стоит 24\.\d+\.\d+/);
});
