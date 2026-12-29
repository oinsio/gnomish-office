import { expect, test } from "vitest";
import { decodeAddress, withoutCurrentFolder } from "./written-path.ts";

test.each([
  ["./docs/rules.md", "docs/rules.md"],
  ["././docs/rules.md", "docs/rules.md"],
  ["docs/a./b.md", "docs/a./b.md"],
  ["../docs/rules.md", "../docs/rules.md"],
])("Путь %s без текущей папки", (written, expected) => {
  expect(withoutCurrentFolder(written)).toBe(expected);
});

test.each([
  ["docs/%D0%BF.md", "docs/п.md"],
  ["docs/100%.md", "docs/100%.md"],
])("Адрес %s со знаками вместо кодов", (written, expected) => {
  expect(decodeAddress(written)).toBe(expected);
});
