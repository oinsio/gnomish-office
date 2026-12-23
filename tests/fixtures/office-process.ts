import { type ChildProcess, spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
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
  const commands = join(folder.path, "commands");
  const openedFile = join(folder.path, "opened.txt");
  mkdirSync(commands);
  for (const command of ["open", "xdg-open"]) {
    const script = `#!/bin/sh\necho "$1" >> "${openedFile}"\nexit ${browserExitCode}\n`;
    writeFileSync(join(commands, command), script);
    chmodSync(join(commands, command), 0o755);
  }
  return {
    home,
    at: (path: string) => join(home, path),
    create: (created: readonly string[]) => createPaths(home, created),
    openedAddresses: () =>
      existsSync(openedFile) ? readFileSync(openedFile, "utf8").trim().split("\n") : [],
    environment: {
      PATH: `${commands}:${process.env.PATH}`,
      HOME: home,
      LC_ALL: "ru_RU.UTF-8",
    } satisfies NodeJS.ProcessEnv,
    remove: folder.remove,
  };
}

export type Computer = ReturnType<typeof createComputer>;

/** Команда запуска, набранная на временном компьютере. */
export function runOffice(
  computer: Computer,
  { port, keys = [] }: { port: number | string; keys?: string[] },
) {
  const child: ChildProcess = spawn(process.execPath, [resolve("bin/gnomish-office.js"), ...keys], {
    cwd: computer.home,
    env: { ...computer.environment, GNOMISH_OFFICE_PORT: String(port) },
  });
  let output = "";
  const { promise: finished, resolve: finish } = Promise.withResolvers<number | null>();
  child.on("exit", (code) => finish(code));
  child.stdout?.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr?.on("data", (chunk) => {
    output += chunk;
  });

  /** Ждёт, пока в терминале появится `text`. */
  async function waitForOutput(text: string): Promise<void> {
    const signal = AbortSignal.timeout(10_000);
    while (!output.includes(text)) {
      if (signal.aborted) throw new Error(`В терминале нет «${text}». Там написано:\n${output}`);
      await new Promise((done) => setTimeout(done, 20));
    }
  }

  return {
    address: `http://127.0.0.1:${port}`,
    output: () => output,
    waitForOutput,
    /** Код завершения. */
    finished,
    signal: (name: NodeJS.Signals) => child.kill(name),
    close: async () => {
      child.kill("SIGKILL");
      await finished;
    },
  };
}

export type Office = ReturnType<typeof runOffice>;

/** Запускает приложение без браузера и ждёт, пока оно заработает. */
export async function startOffice(computer: Computer, port: number): Promise<Office> {
  const office = runOffice(computer, { port, keys: ["--no-open"] });
  await office.waitForOutput(office.address);
  return office;
}
