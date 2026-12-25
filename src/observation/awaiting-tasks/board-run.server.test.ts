import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { placeExecutable } from "../../../tests/fixtures/fake-executable.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { createBoardStart } from "./board-run.ts";

function createClone(name = "bakery", executable = "gnomish") {
  const folder = createTemporaryFolder([`${name}/`]);
  onTestFinished(folder.remove);
  const clone = join(folder.path, name);
  return { folder: folder.path, clone, path: join(clone, executable) };
}

/** Кладёт в клон программу из таких строк. */
function writeProgram(path: string, ...lines: string[]) {
  writeFileSync(path, ["#!/bin/sh", ...lines].join("\n"));
  chmodSync(path, 0o755);
}

const start = createBoardStart({ PATH: process.env.PATH });

// Scenario: observation/awaiting-tasks / С какими словами запущен исполняемый файл
test("С какими словами запущен исполняемый файл: рабочей папкой служит клон", async () => {
  const { clone, path } = createClone();
  const executable = placeExecutable(path);
  await start({ clone, executable: path }).run;
  expect(executable.runs()).toMatchObject([
    { words: ["board", "--json", "--limit=1", `--dir=${clone}`], folder: clone },
  ]);
});

// Scenario: observation/awaiting-tasks / В имени клона есть пробел и точка с запятой
test("В пути к исполняемому файлу есть пробел, кавычка и знак $", async () => {
  const { folder, clone, path } = createClone("my code; touch hacked", `gno'mish "$(touch hacked)`);
  const executable = placeExecutable(path);
  executable.answerWith("ответ");
  expect(await start({ clone, executable: path }).run).toEqual({
    end: "exited",
    code: 0,
    output: "ответ",
    errors: "",
  });
  expect(executable.runs()).toHaveLength(1);
  const files = [folder, clone].flatMap((place) => readdirSync(place));
  expect(files).not.toContain("hacked");
});

// Scenario: observation/awaiting-tasks / С какой подробностью журнала запущен исполняемый файл
test("С какой подробностью журнала запущен исполняемый файл: остальное окружение прежнее", async () => {
  const { clone, path } = createClone();
  const executable = placeExecutable(path);
  const environment = {
    PATH: process.env.PATH,
    GNOMISH_LOG_LEVEL: "DEBUG",
    GNOMISH_HOME: "/Volumes/work/gnomish",
  };
  await createBoardStart(environment)({ clone, executable: path }).run;
  const received = executable.runs()[0]?.environment;
  expect(received).toContain("GNOMISH_LOG_LEVEL=WARN");
  expect(received).toContain("GNOMISH_HOME=/Volumes/work/gnomish");
});

// Scenario: observation/awaiting-tasks / Исполняемый файл сообщил об ошибке
test("Исполняемый файл сообщил об ошибке: получены код и сообщение", async () => {
  const { clone, path } = createClone();
  placeExecutable(path).failWith("tracker unreachable");
  expect(await start({ clone, executable: path }).run).toEqual({
    end: "exited",
    code: 1,
    output: "",
    errors: "tracker unreachable",
  });
});

// Scenario: observation/awaiting-tasks / Исполняемый файл сообщил об ошибке
test("Исполняемый файл исчез между проверкой и запуском", async () => {
  const { clone, path } = createClone();
  expect(await start({ clone, executable: path }).run).toEqual({ end: "missing" });
});

test("По пути папка: программа не запустилась, а приложение работает дальше", async () => {
  const { clone, path } = createClone();
  mkdirSync(path);
  const { run, stop } = start({ clone, executable: path });
  expect(await run).toMatchObject({ end: "notStarted" });
  await stop();
});

test("Слишком длинный ответ обрывается", async () => {
  const { clone, path } = createClone();
  writeProgram(path, "yes");
  expect(await start({ clone, executable: path }).run).toEqual({ end: "tooLong" });
});

const isAlive = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};

// Scenario: observation/awaiting-tasks / Исполняемый файл не отвечает
test.each([
  ["завершается по просьбе", ""],
  ["не слушает просьбу завершиться", "trap '' TERM"],
])(
  "Исполняемый файл не отвечает: программа %s, исчезает и то, что она запустила",
  async (_case, habit) => {
    const { clone, path } = createClone();
    // Программа записывает номер своего процесса и того, который запустила сама, и молчит.
    writeProgram(
      path,
      habit,
      "sleep 600 &",
      'echo "$$ $!" > "$0.pids"',
      "while true; do sleep 1; done",
    );
    const { stop } = start({ clone, executable: path });
    const pids = () => {
      const file = `${path}.pids`;
      return existsSync(file) ? readFileSync(file, "utf8").trim().split(" ").map(Number) : [];
    };
    await expect.poll(pids, { timeout: 5000 }).toHaveLength(2);
    await stop(200);
    await expect.poll(() => pids().some(isAlive)).toBe(false);
  },
);
