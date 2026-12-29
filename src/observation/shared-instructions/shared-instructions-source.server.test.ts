import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createGitClone } from "../../../tests/fixtures/git-clone.ts";
import { withoutComputerSettings } from "../../../tests/fixtures/git-settings.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { createGitStart, hasRepository, type StartGit } from "../git/git-run.ts";
import { createLawSource } from "../law-reading/law-source.ts";
import { readSharedInstructions } from "./shared-instructions-source.ts";

const realGit = createGitStart({ ...process.env, ...withoutComputerSettings });

/** Настоящее хранилище, в коммите которого лежат эти файлы, и чтение общих инструкций из него. */
function openProject(files: Record<string, string>) {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  const clone = createGitClone(join(folder.path, "bakery"));
  clone.commitTo("main", new Map(Object.entries({ "README.md": "Пекарня", ...files })));
  const law = { clone: clone.folder, commit: clone.commitOf("main") };
  const runs: string[] = [];
  const startGit: StartGit = (request) => {
    runs.push(request.words.join(" "));
    return realGit(request);
  };
  const source = createLawSource({ startGit, hasRepository });
  return {
    clone,
    runs,
    read: (commit = law.commit) => readSharedInstructions(source, { ...law, commit }),
  };
}

const known = (text: string, paths: string[] = []) => ({ state: "known", text, paths });
const always = (path: string, text: string) => ({ path, text: known(text), loadedWith: null });

// Scenario: observation/shared-instructions / Файлы двух агентов
test("Файлы двух агентов прочитаны из коммита двумя видами запусков Git", async () => {
  const { read, runs } = openProject({
    "CLAUDE.md": "Пиши по-русски",
    ".claude/CLAUDE.md": "Пиши просто",
    ".claude/rules/tdd.md": "Сначала упавший тест",
    ".claude/rules/ui/states.md": "У экрана четыре состояния",
    "AGENTS.md": "Запускай тесты перед сдачей",
    "docs/AGENTS.md": "Не то",
    ".claude/rules/notes.txt": "Не то",
    ".claude/commands/review.md": "Не то",
  });
  expect(await read()).toEqual({
    state: "known",
    knownAgents: ["claude", "codex"],
    agents: [
      {
        agent: "claude",
        files: [
          always(".claude/CLAUDE.md", "Пиши просто"),
          always(".claude/rules/tdd.md", "Сначала упавший тест"),
          always(".claude/rules/ui/states.md", "У экрана четыре состояния"),
          always("CLAUDE.md", "Пиши по-русски"),
        ],
      },
      { agent: "codex", files: [always("AGENTS.md", "Запускай тесты перед сдачей")] },
    ],
  });
  expect(runs.map((run) => run.split(" ")[0])).toEqual(["ls-tree", "cat-file", "cat-file"]);
});

// Scenario: observation/shared-instructions / Похожие файлы в других местах
test.each([
  ["общих инструкций в коммите нет", {}],
  ["`CLAUDE.md` в коммите является папкой", { "CLAUDE.md/notes.md": "Заметки" }],
  ["в папке правил нет файлов `.md`", { ".claude/rules/notes.txt": "Заметки" }],
])("Общих инструкций нет: %s", async (_case, files) => {
  const { read } = openProject(files);
  expect(await read()).toEqual({ state: "known", knownAgents: ["claude", "codex"], agents: [] });
});

// Scenario: observation/shared-instructions / Правило с перечнем файлов и без него
test("Условное правило знает свой перечень, а в тексте начала нет", async () => {
  const { read } = openProject({
    ".claude/rules/tests.md":
      '---\npaths:\n  - "**/*.test.ts"\n  - tests/**\n---\nПроверяй `docs/cases.md`',
    "CLAUDE.md": "---\npaths: src/**\n---\nПиши по-русски",
    "docs/cases.md": "Случаи",
  });
  const answer = await read();
  expect(answer.state === "known" && answer.agents[0]?.files).toEqual([
    {
      path: ".claude/rules/tests.md",
      text: known("Проверяй `docs/cases.md`", ["docs/cases.md"]),
      loadedWith: ["**/*.test.ts", "tests/**"],
    },
    always("CLAUDE.md", "---\npaths: src/**\n---\nПиши по-русски"),
  ]);
});

// Scenario: observation/shared-instructions / Правка общей инструкции в рабочей папке без коммита
test("Рабочая папка клона на общие инструкции не влияет", async () => {
  const { read, clone } = openProject({ "CLAUDE.md": "Пиши по-русски" });
  writeFileSync(join(clone.folder, "CLAUDE.md"), "Пиши как хочешь");
  writeFileSync(join(clone.folder, "AGENTS.md"), "Файла нет в коммите");
  const answer = await read();
  expect(answer.state === "known" && answer.agents).toEqual([
    { agent: "claude", files: [always("CLAUDE.md", "Пиши по-русски")] },
  ]);
});

// Scenario: observation/shared-instructions / Один файл слишком велик
test("Один файл слишком велик, другой не текст: остальные прочитаны", async () => {
  const { read } = openProject({
    "CLAUDE.md": "я".repeat(500_001),
    ".claude/rules/picture.md": "PNG\0\0",
    ".claude/rules/tdd.md": "Сначала упавший тест",
  });
  const answer = await read();
  expect(answer.state === "known" && answer.agents[0]?.files).toEqual([
    {
      path: ".claude/rules/picture.md",
      text: { state: "unknown", trouble: { reason: "notText" } },
      loadedWith: null,
    },
    always(".claude/rules/tdd.md", "Сначала упавший тест"),
    {
      path: "CLAUDE.md",
      text: { state: "unknown", trouble: { reason: "tooLarge" } },
      loadedWith: null,
    },
  ]);
});

// Scenario: observation/shared-instructions / Файлы двух агентов
test("Название правила записано не латиницей: путь прочитан знак в знак", async () => {
  const { read } = openProject({ ".claude/rules/тесты.md": "Сначала упавший тест" });
  const answer = await read();
  expect(answer.state === "known" && answer.agents[0]?.files).toEqual([
    always(".claude/rules/тесты.md", "Сначала упавший тест"),
  ]);
});

// Scenario: observation/shared-instructions / Git отказал при чтении общих инструкций
test("Коммита нет в клоне: общие инструкции неизвестны, и названа причина", async () => {
  const { read } = openProject({ "CLAUDE.md": "Пиши по-русски" });
  const answer = await read("0".repeat(40));
  expect(answer).toMatchObject({ state: "unknown", trouble: { reason: "gitFailed" } });
});

// Scenario: observation/shared-instructions / Git отказал при чтении общих инструкций
test("В папке клона нет хранилища: общие инструкции неизвестны", async () => {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  const source = createLawSource({ startGit: realGit, hasRepository });
  const law = { clone: folder.path, commit: "0".repeat(40) };
  expect(await readSharedInstructions(source, law)).toEqual({
    state: "unknown",
    trouble: { reason: "noRepository", path: folder.path },
  });
});
