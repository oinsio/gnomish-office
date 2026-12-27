import { appendFileSync, chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { annaHome, type HumanComputer } from "./human-computer.ts";
import type { JournalTimes, WrittenWork } from "./journal-times.ts";

const minuteMs = 60_000;

/** `-03:30` в миллисекундах. */
function shiftMs(shift: string): number {
  const [, sign, hours, minutes] = /^([+-])(\d\d):(\d\d)$/.exec(shift) ?? [];
  if (!sign) throw new Error(`Это не сдвиг времени: ${shift}`);
  return (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * minuteMs;
}

/** Чем кончилась проверка: слово фабрики и только ли она советует. */
export type CheckEnd = { name: string; word: string; isAdvisory?: boolean };

/** Текстовые журналы фабрик. */
export function createFactoryLogs(computer: HumanComputer, times: JournalTimes) {
  const shifts = new Map<string, string>();

  const fileOf = (name: string) => computer.real(`${annaHome}/projects/${name}/logs/default.log`);

  function append(name: string, text: string) {
    mkdirSync(dirname(fileOf(name)), { recursive: true });
    appendFileSync(fileOf(name), text);
  }

  /** Строка в том виде, в котором её пишет Gnomish Factory. */
  function lineOf(name: string, work: WrittenWork, words: string, time = times.next()) {
    const local = new Date(time.getTime() + shiftMs(shifts.get(name) ?? "+05:00"));
    const [date, clock = ""] = local.toISOString().slice(0, -1).split("T");
    const { taskId, stage, attempt } = work;
    const about = `taskId=${taskId}, stage=${stage}, attempt=${attempt}, component=`;
    return `${date} ${clock.replace(".", ",")} [gnomish-slot-${taskId}] INFO  [${about}] c.g.o.g.status.LoggingEventListener - ${words}\n`;
  }

  const write = (name: string, work: WrittenWork, words: string) =>
    append(name, lineOf(name, work, words));

  const startLine = (name: string, work: WrittenWork, check: string) =>
    lineOf(name, work, `check started: ${check}`);

  function finishCheck(
    name: string,
    work: WrittenWork,
    { name: check, word, isAdvisory }: CheckEnd,
  ) {
    const words = `check finished: ${check} -> ${word} (${isAdvisory ? "advisory" : "blocking"})`;
    append(name, lineOf(name, work, words, times.finishCheck(work)));
  }

  function ask(name: string, work: WrittenWork, question: string) {
    const summary = JSON.stringify({ outcome: "decision_request", question, options: [] });
    write(name, work, `round finished: tokens={claude=6/588/28083/55383}, summary=${summary}`);
  }

  function consult(name: string, work: WrittenWork, verdict: string) {
    const { taskId, stage } = work;
    const words = `task=${taskId}, stage=${stage}, round=0, verdict=${verdict}, author=claude`;
    write(name, work, `arbiter consulted: ${words}`);
  }

  function startAttempt(name: string, work: WrittenWork) {
    const { taskId, stage, attempt } = work;
    const key = `AttemptKey[taskId=${taskId}, stage=${stage}, attempt=${attempt}]`;
    write(name, work, `attempt started: ${key}`);
  }

  /** Файл появляется и сразу закрыт для чтения. */
  function close(name: string) {
    append(name, "");
    chmodSync(fileOf(name), 0o000);
  }

  return {
    append,
    startLine,
    startCheck: (name: string, work: WrittenWork, check: string) =>
      append(name, startLine(name, work, check)),
    finishCheck,
    ask,
    consult,
    startAttempt,
    close,
    remove: (name: string) => rmSync(fileOf(name), { force: true }),
    startAnew: (name: string, text: string) => writeFileSync(fileOf(name), text),
    isWritten: (name: string) => existsSync(fileOf(name)),
    writeWithShift: (name: string, shift: string) => shifts.set(name, shift),
  };
}

export type FactoryLogs = ReturnType<typeof createFactoryLogs>;
