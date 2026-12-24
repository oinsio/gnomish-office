import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { knownPrefixes } from "./requirement-links/prefixes.ts";

/** Например: `| `NFR-PE` | Скорость … |`. Строка `NFR-<код>` описывает сразу все коды качества. */
const prefixRow = /^\| `([A-Z]+(?:-[A-Z]+)?)` \|/gm;

test("Словарь программы совпадает с таблицами в requirement-ids.md", () => {
  const rules = readFileSync(".claude/rules/requirement-ids.md", "utf8");
  const described = [...rules.matchAll(prefixRow)].map(([, prefix]) => prefix);
  expect([...knownPrefixes].sort()).toEqual(described.sort());
});
