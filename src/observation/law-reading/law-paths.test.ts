import { expect, test } from "vitest";
import { findMentions, isLawPath, isReadablePath, toProjectPath } from "./law-paths.ts";

// Scenario: observation/law-reading / Причина, по которой текста нет
test.each([
  ["stages/implement/instructions.md", ".gnomish/stages/implement/instructions.md"],
  ["./rules.md", ".gnomish/rules.md"],
  ["stages/../stages/implement/instructions.md", ".gnomish/stages/implement/instructions.md"],
  ["-rules.md", ".gnomish/-rules.md"],
  ["../README.md", undefined],
  ["stages/../../README.md", undefined],
  ["../.gnomishrc", undefined],
  ["/etc/passwd", undefined],
  ["", undefined],
])("Путь %j от папки закона", (path, expected) => {
  expect(toProjectPath(path)).toBe(expected);
});

// Scenario: observation/law-reading / Файл в папке закона
test.each([
  [".gnomish/stages/specify/handoff.md", true],
  [".gnomishrc", false],
  ["docs/.gnomish/rules.md", false],
])("Файл %s входит в закон: %s", (path, expected) => {
  expect(isLawPath(path)).toBe(expected);
});

// Scenario: observation/law-reading / Запрос файла вне клона
test.each([
  ["docs/rules.md", true],
  [".gitignore", true],
  ["docs/a..b.md", true],
  ["../secret.txt", false],
  ["docs/../../bakery/notes.md", false],
  ["docs/..", false],
  ["/etc/passwd", false],
  [".git/config", false],
  [".GIT/config", false],
  [".git", false],
  ["", false],
  ["docs/rules.md\nHEAD:notes.md", false],
])("Путь %j можно спросить у Git: %s", (path, expected) => {
  expect(isReadablePath(path)).toBe(expected);
});

// Scenario: observation/law-reading / Что считается путём
test.each([
  ["Прочитай `docs/rules.md`", ["docs/rules.md"]],
  ["Прочитай `./docs/rules.md`", ["docs/rules.md"]],
  ["`docs/rules.md` и снова `./docs/rules.md`", ["docs/rules.md"]],
  ["Запусти `pnpm test`", []],
  ["Прочитай `docs/\nrules.md`", []],
  ["Прочитай docs/rules.md", []],
  ["Прочитай `` docs/rules.md ``", ["docs/rules.md"]],
  ["Смотри [правила](docs/rules.md)", ["docs/rules.md"]],
  ['Смотри [правила](docs/rules.md "Правила")', ["docs/rules.md"]],
  ["Смотри [правила](<docs/rules.md>)", ["docs/rules.md"]],
  ["Смотри [правила](docs/%D0%BF.md)", ["docs/п.md"]],
  ["Смотри [правила](docs/100%.md)", ["docs/100%.md"]],
  ["[правила]: docs/rules.md", ["docs/rules.md"]],
  ["Смотри [сайт](https://example.com/guide)", []],
  ["Не трогай `../../etc/passwd`", []],
  ["```sh\n`docs/rules.md`\n```\n`docs/other.md`", ["docs/other.md"]],
  ["~~~\n`docs/rules.md`\n~~~", []],
  ["````\n```\n`docs/rules.md`\n````", []],
  ["```\n`docs/rules.md`", []],
  ["~ раз в день\n`docs/rules.md`", ["docs/rules.md"]],
  ["Три знака ``` в строке\n`docs/rules.md`", ["docs/rules.md"]],
  ["```\n``` js\n`docs/rules.md`\n```", []],
  ["Смотри [правила](docs/a:b.md)", ["docs/a:b.md"]],
  ["Прочитай `././docs/rules.md`", ["docs/rules.md"]],
])("Упоминания путей в тексте %j", (text, expected) => {
  expect(findMentions(text)).toEqual(expected);
});
