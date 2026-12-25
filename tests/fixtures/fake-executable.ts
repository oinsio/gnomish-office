import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

/**
 * Подставной исполняемый файл фабрики. Отвечает содержимым файла, который лежит рядом, и записывает,
 * с чем его запустили. Имена файлов рядом начинаются с его собственного имени.
 */
const script = `#!/bin/sh
run=$(mktemp -d "$0.runs/XXXXXX")
printf '%s\\n' "$@" > "$run/words"
env > "$run/environment"
pwd > "$run/folder"
echo $$ > "$run/process"
if [ -f "$0.delay" ]; then sleep "$(cat "$0.delay")"; fi
if [ -f "$0.error" ]; then cat "$0.error" >&2; exit 1; fi
cat "$0.answer"
`;

const allowedToRun = 0o755;
const longerThanTest = "600";

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Задача в ответе исполняемого файла. */
export type BoardRow = { id: string; title: string; parkReason: string };

export const boardAnswer = (
  awaitingHuman: BoardRow[],
  working: string[] = [],
  ready: string[] = [],
) =>
  JSON.stringify({
    version: 1,
    generatedAt: "2026-01-15T12:00:00Z",
    truncated: ready.length > 0,
    ready: { queuedCount: ready.length, rows: ready.map((id) => ({ id, title: id })) },
    working: working.map((id) => ({ id, title: id, holder: "default" })),
    awaitingHuman,
  });

/** Кладёт подставной исполняемый файл по пути `path`. Пока ему не сказали другого, никто не ждёт. */
export function placeExecutable(path: string) {
  mkdirSync(dirname(path), { recursive: true });
  mkdirSync(`${path}.runs`, { recursive: true });
  writeFileSync(`${path}.answer`, boardAnswer([]));
  writeFileSync(path, script);
  chmodSync(path, allowedToRun);

  const change = (part: "delay" | "error", content: string | undefined) => {
    if (content === undefined) rmSync(`${path}.${part}`, { force: true });
    else writeFileSync(`${path}.${part}`, content);
  };
  /** Номер процесса записывается последним. Пока его нет, запуск ещё не описан целиком. */
  const runs = () =>
    readdirSync(`${path}.runs`).flatMap((name) => {
      const read = (part: string) => {
        const file = join(`${path}.runs`, name, part);
        return existsSync(file) ? readFileSync(file, "utf8") : "";
      };
      const pid = Number(read("process"));
      if (!pid) return [];
      return {
        words: read("words").split("\n").slice(0, -1),
        environment: read("environment").split("\n"),
        folder: read("folder").trim(),
        process: pid,
        isAlive: () => isAlive(pid),
      };
    });
  return {
    path,
    runs,
    answerWith: (content: string) => writeFileSync(`${path}.answer`, content),
    failWith: (message: string | undefined) => change("error", message),
    answerAfter: (seconds: number) => change("delay", String(seconds)),
    /** Тест обрывает приложение без предупреждения, и молчащий файл остаётся без присмотра. */
    stopRuns() {
      for (const run of runs()) if (run.isAlive()) process.kill(-run.process, "SIGKILL");
    },
    beSilent: () => change("delay", longerThanTest),
  };
}

export type FakeExecutable = ReturnType<typeof placeExecutable>;
