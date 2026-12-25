import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createMemoryGit } from "../../../tests/fixtures/memory-git.ts";
import { pipelineFiles, simplePipeline } from "../../../tests/fixtures/pipeline-files.ts";
import { createPipelineSource } from "./pipeline-source.ts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const clone = "/code/bakery";

/** Читает конвейер так, как это делает сверка: сначала коммит, потом файлы в нём. */
async function read(git: ReturnType<typeof createMemoryGit>, passMs = 1000) {
  const source = createPipelineSource(git);
  const reading = source
    .findCommit(clone)
    .then(async (commit) => (typeof commit === "string" ? source.read(clone, commit) : commit));
  await vi.advanceTimersByTimeAsync(passMs);
  return reading;
}

const naming = (branch: string, ...names: string[]) =>
  pipelineFiles({ ...simplePipeline(names), taskBranch: branch });
const stagesOf = (result: Awaited<ReturnType<typeof read>>) =>
  "pipeline" in result ? result.pipeline.stages.map(({ name }) => name) : result;

// Scenario: observation/pipeline-reading / Конвейер из основной ветки
test("Конвейер, коммит и дата взяты из основной ветки", async () => {
  const git = createMemoryGit();
  git.commitStages("/code/other", ["archive"]);
  const commit = git.commitStages(clone, ["specify", "deliver"]);
  const result = await read(git);
  expect(result).toMatchObject({ commit, committedAt: "2026-01-02T00:00:00Z" });
  expect(stagesOf(result)).toEqual(["specify", "deliver"]);
});

// Scenario: observation/pipeline-reading / Конвейер из основной ветки
// Scenario: observation/pipeline-reading / Настройки называют другую ветку для новых задач
test.each<[string, (git: ReturnType<typeof createMemoryGit>) => void, unknown]>([
  [
    "основная ветка неизвестна",
    (git) => {
      git.commitStages(clone, ["specify"]);
      git.open(clone).mainBranch = undefined;
    },
    { reason: "mainBranchUnknown" },
  ],
  [
    "основной ветки, которую называет клон, в нём нет",
    (git) => {
      git.open(clone).mainBranch = "trunk";
    },
    { reason: "branchMissing", branch: "trunk" },
  ],
  [
    "настройки называют другую ветку",
    (git) => {
      git.commit(clone, naming("develop", "specify"));
      git.commitStages(clone, ["review"], "develop");
    },
    ["review"],
  ],
  [
    "в названии другой ветки есть дефис, точка и косая черта",
    (git) => {
      git.commit(clone, naming("release/v-1.18", "specify"));
      git.commitStages(clone, ["review"], "release/v-1.18");
    },
    ["review"],
  ],
  [
    "настройки называют ту же ветку",
    (git) => {
      git.commit(clone, naming("main", "specify"));
    },
    ["specify"],
  ],
  [
    "в названной ветке названа третья: она не учитывается",
    (git) => {
      git.commit(clone, naming("develop", "specify"));
      git.commit(clone, naming("next", "review"), "develop");
      git.commitStages(clone, ["deliver"], "next");
    },
    ["review"],
  ],
  [
    "названной ветки нет",
    (git) => {
      git.commit(clone, naming("v1.18", "specify"));
    },
    { reason: "branchMissing", branch: "v1.18" },
  ],
])("Ветка для новых задач: %s", async (_case, prepare, expected) => {
  const git = createMemoryGit();
  prepare(git);
  expect(stagesOf(await read(git))).toEqual(expected);
});

// Scenario: observation/pipeline-reading / Название ветки похоже на ключ команды
test.each(["-x", "a..b", "../main", "main~1", "dev^", "a:b", "@{1}", "a b"])(
  "Название ветки %s: Git с таким словом не запускается",
  async (branch) => {
    const git = createMemoryGit();
    git.commit(clone, naming(branch, "specify"));
    expect(await read(git)).toEqual({ reason: "branchMissing", branch });
    expect(git.runs.filter(({ words }) => words.join(" ").includes(branch))).toEqual([]);
  },
);

// Scenario: observation/pipeline-reading / По пути клона нет хранилища Git
test("Хранилища нет: Git не запускается", async () => {
  const git = createMemoryGit();
  expect(await read(git)).toEqual({ reason: "noRepository", path: clone });
  expect(git.runs).toEqual([]);
});

// Scenario: observation/pipeline-reading / Этап с арбитром и контрольной точкой
test("Файлы указаний, критериев и правил арбитра не запрашиваются", async () => {
  const git = createMemoryGit();
  git.commitStages(clone, ["specify", "deliver"]);
  await read(git);
  const asked = git.runs.flatMap(({ input = "" }) => input.trimEnd().split("\n"));
  const paths = asked.filter(Boolean).map((line) => line.split(":")[1]);
  expect([...new Set(paths)]).toEqual([
    ".gnomish/config.yaml",
    ".gnomish/pipeline.yaml",
    ".gnomish/stages/specify/stage.yaml",
    ".gnomish/stages/deliver/stage.yaml",
  ]);
});

// Scenario: observation/pipeline-reading / Файл конвейера записан с ошибкой
test("Лишняя папка этапа пропущена, а русские буквы в файле не ломают чтение следующего", async () => {
  const git = createMemoryGit();
  const files = pipelineFiles(simplePipeline(["specify", "deliver"]));
  files.set("stages/forgotten/stage.yaml", "не YAML: [");
  files.set("stages/specify/stage.yaml", "# Ёж\nexecutor: {type: агент}\nadvancement: auto\n");
  git.commit(clone, files);
  const result = await read(git);
  expect(stagesOf(result)).toEqual(["specify", "deliver"]);
  expect(result).toMatchObject({
    pipeline: { stages: [{ executor: { kind: "unknown", word: "агент" } }, {}] },
  });
});

const long = "ю".repeat(600);

// Scenario: observation/pipeline-reading / Git завершился с ошибкой
test.each([
  ["fatal: bad object HEAD", "fatal: bad object HEAD"],
  ["\nfatal: первая строка\nвторая строка\n", "fatal: первая строка"],
  [long, "ю".repeat(500)],
  ["", ""],
])("Git завершился с ошибкой %j", async (failure, message) => {
  const git = createMemoryGit();
  git.open(clone).failure = failure;
  expect(await read(git)).toEqual({ reason: "gitFailed", message });
});

// Scenario: observation/pipeline-reading / Git завершился с ошибкой
test("Вместо ответа пришёл другой текст", async () => {
  const git = createMemoryGit();
  git.open(clone).gibberish = "Добро пожаловать\nи ещё";
  expect(await read(git)).toEqual({ reason: "gitFailed", message: "Добро пожаловать" });
});

// Scenario: observation/pipeline-reading / Git завершился с ошибкой
test.each(["rev-parse", "log", "cat-file"])(
  "Другой текст пришёл в ответ на %s",
  async (command) => {
    const git = createMemoryGit();
    git.commitStages(clone, ["specify"]);
    const startGit: typeof git.startGit = (request) =>
      request.words[0] === command
        ? {
            run: Promise.resolve({ end: "exited", code: 0, output: "hello", errors: "" }),
            stop: async () => undefined,
          }
        : git.startGit(request);
    expect(await read({ ...git, startGit })).toEqual({ reason: "gitFailed", message: "hello" });
  },
);

test.each([
  [{ end: "missing" as const }, { reason: "gitMissing" }],
  [
    { end: "notStarted" as const, message: "EACCES" },
    { reason: "gitFailed", message: "EACCES" },
  ],
  [{ end: "tooLong" as const }, { reason: "gitFailed", message: "" }],
])("Запуск кончился так: %j", async (run, expected) => {
  const git = createMemoryGit();
  git.commitStages(clone, ["specify"]);
  const startGit = () => ({ run: Promise.resolve(run), stop: async () => undefined });
  expect(await read({ ...git, startGit })).toEqual(expected);
});

test.each([
  [
    "вместо файлов в коммите папки",
    { end: "exited" as const, code: 0, output: "a1 tree 3\nxyz\na2 tree 3\nxyz\n", errors: "" },
    { reason: "noPipeline" },
  ],
  [
    "ответ оборван на размере файла",
    { end: "exited" as const, code: 0, output: "a1 blob 10", errors: "" },
    { reason: "gitFailed", message: "a1 blob 10" },
  ],
  [
    "Git назвал файлы, но завершился с ошибкой",
    {
      end: "exited" as const,
      code: 128,
      output: "a1 blob 0\n\na2 blob 0\n\n",
      errors: "fatal: сбой",
    },
    { reason: "gitFailed", message: "fatal: сбой" },
  ],
  ["Git пропал с компьютера", { end: "missing" as const }, { reason: "gitMissing" }],
])("Чтение файлов коммита: %s", async (_case, run, expected) => {
  const git = createMemoryGit();
  git.commitStages(clone, ["specify"]);
  const startGit: typeof git.startGit = (request) =>
    request.words[0] === "cat-file"
      ? { run: Promise.resolve(run), stop: async () => undefined }
      : git.startGit(request);
  expect(await read({ ...git, startGit })).toEqual(expected);
});

// Scenario: observation/pipeline-reading / Git не отвечает
test.each([
  [29, ["specify"], false],
  [31, { reason: "gitSilent" }, true],
])("Git ответил через %i секунд", async (seconds, expected, isStopped) => {
  const git = createMemoryGit();
  git.commitStages(clone, ["specify"]);
  git.open(clone).delayMs = seconds * 1000;
  expect(stagesOf(await read(git, 300_000))).toEqual(expected);
  expect(git.runs[0]?.isStopped).toBe(isStopped);
});

// Scenario: observation/pipeline-reading / Git не отвечает
test("Диск не говорит, есть ли хранилище: Git считается молчащим, второй вопрос не задаётся", async () => {
  const git = createMemoryGit();
  const hasRepository = vi.fn(() => new Promise<boolean>(() => undefined));
  const source = createPipelineSource({ ...git, hasRepository });
  const first = source.findCommit(clone);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(await first).toEqual({ reason: "gitSilent" });
  expect(await source.findCommit(clone)).toEqual({ reason: "gitSilent" });
  expect(hasRepository).toHaveBeenCalledOnce();
});
