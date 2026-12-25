import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { createFakeGit } from "./fake-git.ts";
import { createPaths, createTemporaryFolder } from "./temporary-folder.ts";

export async function findFreePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  await new Promise((done) => server.close(done));
  if (address === null || typeof address === "string") throw new Error("Порт не получен");
  return address.port;
}

/** Временный компьютер человека: домашняя папка и поддельная команда, которая открывает браузер. */
export function createComputer(paths: readonly string[] = [], browserExitCode = 0) {
  const folder = createTemporaryFolder(["home/", ...paths.map((path) => `home/${path}`)]);
  const home = join(folder.path, "home");
  const openedFile = join(folder.path, "opened.txt");
  const git = createFakeGit(join(folder.path, "git"));
  const commands = resolve("tests/fixtures/commands");

  function openedAddresses(): string[] {
    if (!existsSync(openedFile)) return [];
    return readFileSync(openedFile, "utf8").trim().split("\n");
  }

  function remove() {
    git.stopRuns();
    folder.remove();
  }

  return {
    home,
    at: (path: string) => join(home, path),
    create: (created: readonly string[]) => createPaths(home, created),
    openedAddresses,
    git,
    environment: {
      ...git.environment,
      PATH: `${git.programFolder}:${commands}:${process.env.PATH}`,
      OPENED_ADDRESSES_FILE: openedFile,
      BROWSER_EXIT_CODE: String(browserExitCode),
      HOME: home,
      LC_ALL: "ru_RU.UTF-8",
    } satisfies NodeJS.ProcessEnv,
    /** Системных папок здесь нет: на Linux `git` лежит и в `/usr/bin`, и в `/bin`. */
    pathWithoutGit: commands,
    remove,
  };
}

export type Computer = ReturnType<typeof createComputer>;

type LaunchSettings = {
  port: number | string;
  keys?: string[];
  environment?: NodeJS.ProcessEnv;
  /** Папка с приложением. */
  root?: string;
};

/** Команда запуска, набранная на временном компьютере. */
export function runOffice(
  computer: Computer,
  { port, keys = [], environment = {}, root = "." }: LaunchSettings,
) {
  const child: ChildProcess = spawn(
    process.execPath,
    [resolve(root, "bin/gnomish-office.js"), ...keys],
    {
      cwd: computer.home,
      env: { ...computer.environment, GNOMISH_OFFICE_PORT: String(port), ...environment },
    },
  );
  const startedAt = performance.now();
  let signalledAt = startedAt;
  let finishedAt = Number.NaN;
  let output = "";
  const { promise: finished, resolve: finish } = Promise.withResolvers<number | null>();
  child.on("exit", (code) => {
    finishedAt = performance.now();
    finish(code);
  });
  child.stdout?.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr?.on("data", (chunk) => {
    output += chunk;
  });

  /** Ждёт, пока в терминале появится `text`. */
  async function waitForOutput(text: string): Promise<void> {
    const deadline = AbortSignal.timeout(10_000);
    while (!output.includes(text)) {
      if (deadline.aborted) throw new Error(`В терминале нет «${text}». Там написано:\n${output}`);
      await new Promise((done) => setTimeout(done, 20));
    }
  }

  function signal(name: NodeJS.Signals) {
    signalledAt = performance.now();
    child.kill(name);
  }

  async function close() {
    child.kill("SIGKILL");
    await finished;
  }

  return {
    address: `http://127.0.0.1:${port}`,
    output: () => output,
    waitForOutput,
    /** Код завершения. */
    finished,
    signal,
    /** Сколько работала завершившаяся программа. */
    lifetimeMs: () => finishedAt - startedAt,
    /** Сколько прошло от последнего сигнала до завершения. */
    stoppedInMs: () => finishedAt - signalledAt,
    close,
  };
}

export type Office = ReturnType<typeof runOffice>;

/** Запускает приложение без браузера и ждёт, пока оно заработает. */
export async function startOffice(
  computer: Computer,
  port: number,
  environment: NodeJS.ProcessEnv = {},
): Promise<Office> {
  const office = runOffice(computer, { port, keys: ["--no-open"], environment });
  await office.waitForOutput(office.address);
  return office;
}
