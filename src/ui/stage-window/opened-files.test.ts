import { describe, expect, test } from "vitest";
import { goBack, noFiles, openFile } from "./opened-files.ts";

describe("Файлы, открытые по ссылкам", () => {
  // Scenario: ui/stage-window / Переход к файлу и назад
  test("Из файла перешли ко второму: «Назад» возвращает первый, а потом разделы", () => {
    const second = openFile(openFile(noFiles, "a.md"), "b.md");
    expect(goBack(second)).toEqual(["a.md"]);
    expect(goBack(goBack(second))).toEqual([]);
  });

  // Scenario: ui/stage-window / Переход к файлу и назад
  test("Файл открыли дважды подряд: «Назад» возвращает разделы", () => {
    expect(goBack(openFile(openFile(noFiles, "a.md"), "a.md"))).toEqual([]);
  });

  test("К тому же файлу вернулись по ссылке из другого", () => {
    const files = ["a.md", "b.md", "a.md"].reduce(openFile, noFiles);
    expect(files).toEqual(["a.md", "b.md", "a.md"]);
  });
});
