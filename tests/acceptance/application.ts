import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readEvents } from "../fixtures/event-reader.ts";
import { type Office, runOffice } from "../fixtures/office-process.ts";
import { buildWithLocales } from "./application-build.ts";
import type { HumanComputer } from "./human-computer.ts";
import { createRequests } from "./requests.ts";
import { createScenarioNames } from "./scenario-names.ts";

/** Запуск и завершение приложения командой в терминале. */
function createLauncher(computer: HumanComputer, port: number) {
  const shiftFile = join(dirname(computer.home), "time-shift.txt");
  const environment: NodeJS.ProcessEnv = {
    NODE_OPTIONS: `--import=${pathToFileURL(resolve("tests/fixtures/shifted-time.js")).href}`,
    TIME_SHIFT_FILE: shiftFile,
  };
  const locales = new Map<string, unknown>();
  const launched: Office[] = [];
  let build: ReturnType<typeof buildWithLocales> | undefined;
  let running: Office | undefined;

  /** Набирает команду запуска и ждёт, пока приложение ответит в терминале или завершится. */
  async function launch(keys: string[] = []) {
    if (locales.size > 0) build ??= buildWithLocales(locales);
    const root = build?.root ?? ".";
    const office = runOffice(computer, { port, keys, environment, root });
    launched.push(office);
    await Promise.race([office.waitForOutput("http://"), office.finished]);
    running ??= office;
    return office;
  }

  const start = async () => running ?? launch(["--no-open"]);

  async function stop(signal: NodeJS.Signals) {
    const office = await start();
    office.signal(signal);
    running = undefined;
    return office.finished;
  }

  /** Последняя набранная команда запуска. */
  function lastLaunch() {
    const last = launched.at(-1);
    if (!last) throw new Error("Приложение ещё не запускали");
    return last;
  }

  /** Переводит часы приложения на это время сегодняшнего дня. Работающее приложение видит его сразу. */
  function setTime(time: string) {
    const [hour = 0, minute = 0] = time.split(":").map(Number);
    const wanted = new Date();
    wanted.setHours(hour, minute, 1, 0);
    writeFileSync(shiftFile, String(wanted.getTime() - Date.now()));
  }

  async function close() {
    await Promise.all(launched.map((office) => office.close()));
    build?.remove();
  }

  return { environment, locales, setTime, launch, start, lastLaunch, stop, close };
}

/** Приложение на компьютере человека. */
export async function createApplication(computer: HumanComputer) {
  const names = await createScenarioNames(computer.real);
  const address = () => names.real("http://127.0.0.1:4747");
  const launcher = createLauncher(computer, names.port());
  const cleanups: (() => unknown)[] = [];

  async function isAnswering(named?: string) {
    const health = `http://127.0.0.1:${names.port(named)}/api/health`;
    const answer = await fetch(health).catch(() => undefined);
    return answer?.ok === true && (await answer.text()).includes("gnomish-office");
  }

  /** Сведения о фабриках, которые приложение присылает странице. */
  async function readFound() {
    await launcher.start();
    const events = await readEvents(address());
    cleanups.push(events.stop);
    return events;
  }

  async function leave() {
    for (const cleanup of cleanups) await cleanup();
    await launcher.close();
  }

  return {
    ...names,
    ...launcher,
    ...createRequests(names.port()),
    computer,
    address,
    cleanLater: (cleanup: () => unknown) => cleanups.push(cleanup),
    isAnswering,
    readFound,
    leave,
  };
}

export type Application = Awaited<ReturnType<typeof createApplication>>;
