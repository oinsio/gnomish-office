import { chmodSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { readEvents } from "../../tests/fixtures/event-reader.ts";
import { createGitClone } from "../../tests/fixtures/git-clone.ts";
import {
  type Computer,
  createComputer,
  findFreePort,
  startOffice,
} from "../../tests/fixtures/office-process.ts";
import { pipelineFiles, simplePipeline } from "../../tests/fixtures/pipeline-files.ts";

/** Изменение видно на открытой странице не позже чем через 2 секунды. */
const freshness = { timeout: 2000 };

/** Файлы в папке `.gnomish` хранилища. */
const pipelineOf = (...names: string[]) =>
  new Map(
    Array.from(pipelineFiles(simplePipeline(names)), ([path, text]) => [`.gnomish/${path}`, text]),
  );

function createBakery(clones: readonly string[], paths: readonly string[] = []) {
  const computer = createComputer([".gnomish/projects/bakery/serve/default/", ...paths]);
  onTestFinished(computer.remove);
  const lines = clones.map((clone, index) => `  '${index}': '${computer.at(clone)}'\n`);
  writeFileSync(computer.at(".gnomish/projects/bakery/project.yaml"), `clones:\n${lines.join("")}`);
  return computer;
}

async function openOffice(computer: Computer) {
  const office = await startOffice(computer, await findFreePort());
  onTestFinished(office.close);
  const post = async (address: string, wish: unknown, origin = office.address) => {
    const response = await fetch(`${office.address}/api/${address}`, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(wish),
    });
    const text = await response.text();
    return text ? JSON.parse(text) : response.status;
  };
  const open = async () => {
    const events = await readEvents(office.address);
    onTestFinished(events.stop);
    const knowledge = () => events.pipelines()?.factories[0]?.knowledge;
    const known = () => {
      const current = knowledge();
      return current?.state === "known"
        ? current.pipeline.stages.map(({ name }) => name)
        : current?.state;
    };
    const trouble = () => {
      const current = knowledge();
      return current?.state === "unknown" ? current.trouble : current?.state;
    };
    return {
      interval: () => events.pipelines()?.checkIntervalSeconds,
      factories: () => events.pipelines()?.factories,
      brokenFile: () => events.pipelines()?.brokenSettingsFile,
      known,
      trouble,
    };
  };
  return {
    open,
    office,
    chooseClone: (clone: string) =>
      post("factory-clone", {
        factory: { home: computer.at(".gnomish"), project: "bakery", instanceName: "default" },
        clone,
      }),
    setInterval: (seconds: unknown, origin?: string) => post("check-interval", { seconds }, origin),
  };
}

// Scenario: observation/pipeline-reading / Конвейер из основной ветки
test.each(["master", "trunk"])("Основная ветка называется %s", async (branch) => {
  const computer = createBakery(["code/bakery"]);
  const clone = createGitClone(computer.at("code/bakery"), branch);
  clone.commitTo(branch, pipelineOf("specify", "deliver"));
  clone.knowMainBranch();
  const page = await (await openOffice(computer)).open();
  await expect.poll(page.known).toEqual(["specify", "deliver"]);
});

// Scenario: observation/pipeline-reading / Конвейер из основной ветки
test("Компьютер занят, и каждый запуск Git идёт долго: конвейер всё равно прочитан", async () => {
  const computer = createBakery(["code/bakery"]);
  const clone = createGitClone(computer.at("code/bakery"));
  clone.commitTo("main", pipelineOf("specify"));
  clone.knowMainBranch();
  computer.git.answerAfter(clone.folder, 0.3);
  const page = await (await openOffice(computer)).open();
  await expect.poll(page.known).toEqual(["specify"]);
});

// Scenario: observation/pipeline-reading / Рабочая папка стоит на другой ветке
test("Местная ветка main ушла вперёд: конвейер из копии origin/main", async () => {
  const computer = createBakery(["code/bakery"]);
  const clone = createGitClone(computer.at("code/bakery"));
  clone.commitTo("main", pipelineOf("specify", "deliver"));
  clone.knowMainBranch();
  clone.commitToLocal("main", pipelineOf("review"));
  const page = await (await openOffice(computer)).open();
  await expect.poll(page.known).toEqual(["specify", "deliver"]);
});

// Scenario: observation/pipeline-reading / Git запускается только для чтения
test("В пути клона есть пробел, точка с запятой и кавычка", async () => {
  const path = `code/my "bakery"; touch hacked`;
  const computer = createBakery([path]);
  const clone = createGitClone(computer.at(path));
  clone.commitTo("main", pipelineOf("specify"));
  clone.knowMainBranch();
  const page = await (await openOffice(computer)).open();
  await expect.poll(page.known).toEqual(["specify"]);
  expect(computer.git.runsIn(clone.folder).length).toBeGreaterThan(0);
});

// Scenario: observation/pipeline-reading / Конвейер из основной ветки
test("Окружение приложения называет чужое хранилище: конвейер всё равно из клона", async () => {
  const computer = createBakery(["code/bakery"]);
  const clone = createGitClone(computer.at("code/bakery"));
  clone.commitTo("main", pipelineOf("specify"));
  clone.knowMainBranch();
  const other = createGitClone(computer.at("code/other"));
  Object.assign(computer.environment, { GIT_DIR: `${other.folder}/.git` });
  const page = await (await openOffice(computer)).open();
  await expect.poll(page.known).toEqual(["specify"]);
});

// Scenario: observation/pipeline-reading / По пути клона нет хранилища Git
test("По пути клона лежит файл", async () => {
  const computer = createBakery(["bakery.txt"]);
  writeFileSync(computer.at("bakery.txt"), "не папка");
  const page = await (await openOffice(computer)).open();
  const path = computer.at("bakery.txt");
  await expect.poll(page.trouble).toEqual({ reason: "noRepository", path });
});

// Scenario: observation/pipeline-reading / По пути клона нет хранилища Git
test("Клон лежит внутри чужого хранилища, а своего у него нет", async () => {
  const computer = createBakery(["code/bakery"], ["code/bakery/"]);
  const outer = createGitClone(computer.at("code"));
  outer.commitTo("main", pipelineOf("specify"));
  outer.knowMainBranch();
  const page = await (await openOffice(computer)).open();
  const path = computer.at("code/bakery");
  await expect.poll(page.trouble).toEqual({ reason: "noRepository", path });
});

// Scenario: observation/pipeline-reading / Клон не выбран
// Scenario: observation/pipeline-reading / Человек выбрал другой клон
test("Человек выбирает клон, а потом другой, у которого конвейер неизвестен", async () => {
  const computer = createBakery(["code/bakery", "code/runner"], ["code/runner/"]);
  const clone = createGitClone(computer.at("code/bakery"));
  clone.commitTo("main", pipelineOf("specify"));
  clone.knowMainBranch();
  const { open, chooseClone } = await openOffice(computer);
  const page = await open();
  await expect.poll(page.trouble).toEqual({ reason: "cloneNotChosen" });
  await chooseClone(clone.folder);
  await expect.poll(page.known, freshness).toEqual(["specify"]);
  const path = computer.at("code/runner");
  await chooseClone(path);
  await expect.poll(page.trouble, freshness).toEqual({ reason: "noRepository", path });
});

// Scenario: observation/pipeline-reading / Чтение конвейера ничего не меняет в клоне
test.each([
  ["основная ветка неизвестна", "mainBranchUnknown", () => undefined],
  [
    "Git отказал",
    "gitFailed",
    ({ git }: Computer, clone: string) => git.failIn(clone, "fatal: bad object HEAD"),
  ],
])("Клон прежний, хотя %s", async (_case, reason, spoil) => {
  const computer = createBakery(["code/bakery"]);
  const clone = createGitClone(computer.at("code/bakery"));
  clone.commitTo("main", pipelineOf("specify"));
  spoil(computer, clone.folder);
  const changedAt = () =>
    [clone.folder, join(clone.folder, ".git")].map((path) => statSync(path).mtimeMs);
  const before = changedAt();
  const page = await (await openOffice(computer)).open();
  await expect.poll(page.trouble).toMatchObject({ reason });
  expect(changedAt()).toEqual(before);
});

// Scenario: observation/pipeline-reading / Git не отвечает
test("Приложение завершают, пока Git молчит: Git остановлен вместе с ним", async () => {
  const computer = createBakery(["code/bakery"]);
  const clone = createGitClone(computer.at("code/bakery"));
  computer.git.beSilentIn(clone.folder);
  const { open, office } = await openOffice(computer);
  await open();
  const runs = () => computer.git.runsIn(clone.folder);
  await expect.poll(runs).toHaveLength(1);
  office.signal("SIGTERM");
  await office.finished;
  expect(office.stoppedInMs()).toBeLessThan(2000);
  expect(runs().map((run) => run.isAlive())).toEqual([false]);
});

// Scenario: observation/pipeline-reading / Негодный промежуток сверки
test("Просьбу о промежутке прислал чужой сайт: промежуток прежний", async () => {
  const { open, setInterval } = await openOffice(createBakery([]));
  const page = await open();
  expect(await setInterval(300, "https://example.com")).toBe(403);
  await expect.poll(page.interval).toBe(60);
});

// Scenario: observation/pipeline-reading / Промежуток сверки виден на другой странице
test("Две страницы задают промежуток почти одновременно: обе показывают один и тот же", async () => {
  const computer = createBakery([]);
  const { open, setInterval } = await openOffice(computer);
  const pages = await Promise.all([open(), open()]);
  await Promise.all([setInterval(100), setInterval(200)]);
  const file = computer.at(".gnomish-office/settings.json");
  const { pipelineCheckIntervalSeconds: saved } = JSON.parse(readFileSync(file, "utf8"));
  expect([100, 200]).toContain(saved);
  await expect.poll(() => pages.map((page) => page.interval()), freshness).toEqual([saved, saved]);
});

// Scenario: observation/pipeline-reading / Промежуток сверки не удалось записать
test("Запись не удалась, потом удалась", async () => {
  const computer = createBakery([], [".gnomish-office/"]);
  const file = computer.at(".gnomish-office/settings.json");
  chmodSync(dirname(file), 0o500);
  const { open, setInterval } = await openOffice(computer);
  const page = await open();
  expect(await setInterval(300)).toEqual({ outcome: "notSaved", file });
  chmodSync(dirname(file), 0o700);
  expect(await setInterval(300)).toEqual({ outcome: "accepted" });
  await expect.poll(page.interval, freshness).toBe(300);
});

// Scenario: observation/pipeline-reading / Файл с настройками приложения испорчен
test("Файл с настройками исправили: менять промежуток можно после нового запуска", async () => {
  const computer = createBakery([]);
  const file = computer.at(".gnomish-office/settings.json");
  mkdirSync(dirname(file));
  writeFileSync(file, "{");
  const first = await openOffice(computer);
  const page = await first.open();
  await expect.poll(page.brokenFile).toBe(file);
  rmSync(file);
  expect(await first.setInterval(300)).toEqual({ outcome: "fileBroken", file });
  const second = await openOffice(computer);
  expect(await second.setInterval(300)).toEqual({ outcome: "accepted" });
});

// Scenario: observation/hidden-factories / Клон общий со скрытой фабрикой
test("Скрытая фабрика со снимком и клоном: о ней ничего не известно, Git не запускается", async () => {
  const computer = createBakery(["code/bakery"]);
  const clone = createGitClone(computer.at("code/bakery"));
  const bakery = { home: computer.at(".gnomish"), project: "bakery", instanceName: "default" };
  mkdirSync(computer.at(".gnomish-office"));
  writeFileSync(
    computer.at(".gnomish-office/hidden.json"),
    JSON.stringify({ version: 1, factories: [bakery], projects: [] }),
  );
  const page = await (await openOffice(computer)).open();
  await expect.poll(page.factories).toEqual([]);
  expect(computer.git.runsIn(clone.folder)).toEqual([]);
});
