import { expect, test } from "vitest";
import { readSpecFilesAt, splitContents } from "./commit-files.ts";

// Scenario: tooling/check-layers / Изменён текст одного сценария
test("Изменён текст одного сценария: прежние тексты разделены по размеру в байтах", () => {
  const answer = "13\nЗвонок\n\n0\n\n5\n42\nab\n";
  expect(splitContents(answer, ["bell.md", "empty.md", "door.md"])).toEqual([
    ["bell.md", "Звонок\n"],
    ["empty.md", ""],
    ["door.md", "42\nab"],
  ]);
});

// Scenario: tooling/check-layers / Отбору что-то помешало
test("Отбору что-то помешало: файла в коммите не оказалось", () => {
  expect(() => splitContents("HEAD:bell.md missing\n", ["bell.md"])).toThrow(
    new Error("Git не отдал bell.md"),
  );
});

// Scenario: tooling/check-layers / Изменён текст одного сценария
test("Изменён текст одного сценария: прежний текст читается из настоящего коммита", () => {
  const files = readSpecFilesAt("HEAD");
  expect(files.get("openspec/specs/app/launch/spec.md")).toMatch(/^# launch Specification\n/);
  expect(files.has("openspec/config.yaml")).toBe(false);
});
