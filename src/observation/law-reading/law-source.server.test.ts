import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createGitClone } from "../../../tests/fixtures/git-clone.ts";
import { withoutComputerSettings } from "../../../tests/fixtures/git-settings.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { createGitStart, hasRepository, type StartGit } from "../git/git-run.ts";
import { createLawSource } from "./law-source.ts";

const realGit = createGitStart({ ...process.env, ...withoutComputerSettings });

/** Настоящее хранилище, в котором лежат эти файлы, и чтение закона из него. */
function openLaw(files: Record<string, string>) {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  const clone = createGitClone(join(folder.path, "bakery"));
  clone.commitTo("main", new Map(Object.entries(files)));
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
    texts: (...paths: string[]) => source.readTexts(law, paths),
    file: (path: string, commit = law.commit) => source.readFile({ ...law, commit }, path),
  };
}

const known = (text: string, paths: string[] = []) => ({ state: "known", text, paths });
const unknown = (reason: string) => ({ state: "unknown", trouble: { reason } });

// Scenario: observation/law-reading / Тексты закона одного этапа
test("У каждой оценки свои критерии, а файл с одним путём назван один раз", async () => {
  const { texts } = openLaw({ ".gnomish/style.md": "Стиль", ".gnomish/tests.md": "Тесты" });
  expect(await texts("style.md", "tests.md", "style.md")).toEqual(
    new Map([
      ["style.md", known("Стиль")],
      ["tests.md", known("Тесты")],
    ]),
  );
});

// Scenario: observation/law-reading / Тексты закона одного этапа
test.each([
  ["пустой файл", ""],
  ["переносы строк Windows и разные письменности", "Қазақша\r\n日本語 🧙\r\n"],
])("Текст прочитан знак в знак: %s", async (_case, text) => {
  const { file, texts } = openLaw({ ".gnomish/rules.md": text });
  expect((await texts("rules.md")).get("rules.md")).toEqual(known(text));
  expect((await file(".gnomish/rules.md")).text).toEqual(known(text));
});

// Scenario: observation/law-reading / Причина, по которой текста нет
test.each([
  ["/etc/passwd", unknown("outsideLaw")],
  ["../README.md", unknown("outsideLaw")],
  ["stages/../stages/rules.md", known("Правила")],
  ["stages", unknown("fileMissing")],
  ["no.md", unknown("fileMissing")],
  ["-no.md", unknown("fileMissing")],
  ["stages/rules.md\nstages/rules.md", unknown("fileMissing")],
  ["picture", unknown("notText")],
  ["limit.md", known("а".repeat(500_000))],
  ["large.md", unknown("tooLarge")],
])("Текст по пути %j", async (path, expected) => {
  const { texts } = openLaw({
    "README.md": "Пекарня",
    ".gnomish/stages/rules.md": "Правила",
    ".gnomish/picture": "PNG\0",
    ".gnomish/limit.md": "а".repeat(500_000),
    ".gnomish/large.md": `${"а".repeat(500_000)}!`,
  });
  const read = await texts(path, "stages/rules.md");
  expect(read.get(path)).toEqual(expected);
  expect(read.get("stages/rules.md")).toEqual(known("Правила"));
});

// Scenario: observation/law-reading / Что считается путём
test("Ссылками служат только файлы коммита, и Git проверяет их одним запуском", async () => {
  const words = Array.from({ length: 500 }, (_, place) => `\`word-${place}\``).join(" ");
  const { texts, runs } = openLaw({
    ".gnomish/rules.md": `${words} \`docs\` \`docs/a.md\` [б](docs/б.md) \`tasks.md\``,
    "docs/a.md": "а",
    "docs/б.md": "б",
  });
  const text = (await texts("rules.md")).get("rules.md");
  expect(text).toMatchObject({ paths: ["docs/a.md", "docs/б.md"] });
  expect(runs).toEqual(["cat-file --batch-check", "cat-file --batch", "cat-file --batch-check"]);
});

// Scenario: observation/law-reading / Файл вне папки закона
test.each([
  ["docs/a.md", { isLaw: false, text: known("Прочитай `.gnomishrc`", [".gnomishrc"]) }],
  [".gnomishrc", { isLaw: false, text: known("настройки") }],
  [".gnomish/rules.md", { isLaw: true, text: known("Правила") }],
  ["large.md", { isLaw: false, text: unknown("tooLarge") }],
])("Файл по ссылке %s", async (path, expected) => {
  const { file } = openLaw({
    "docs/a.md": "Прочитай `.gnomishrc`",
    ".gnomishrc": "настройки",
    ".gnomish/rules.md": "Правила",
    "large.md": "а".repeat(500_001),
  });
  expect(await file(path)).toEqual(expected);
});

// Scenario: observation/law-reading / Запрос файла вне клона
test("Путь, который выходит из клона и возвращается, до Git не доходит", async () => {
  const { file, runs } = openLaw({ "notes.md": "Заметки" });
  expect(await file("../bakery/notes.md")).toEqual({ isLaw: false, text: unknown("fileMissing") });
  expect(runs).toEqual([]);
});

// Scenario: observation/law-reading / Запрос файла вне клона
test("Коммита нет в клоне", async () => {
  const { file } = openLaw({ "notes.md": "Заметки" });
  const absent = "0123456789012345678901234567890123456789";
  expect((await file("notes.md", absent)).text).toEqual(unknown("fileMissing"));
});

test("В клоне больше нет хранилища", async () => {
  const { clone, texts, file } = openLaw({ ".gnomish/rules.md": "Правила" });
  clone.removeRepository();
  const trouble = { reason: "noRepository", path: clone.folder };
  expect((await texts("rules.md")).get("rules.md")).toEqual({ state: "unknown", trouble });
  expect((await file("notes.md")).text).toEqual({ state: "unknown", trouble });
});
