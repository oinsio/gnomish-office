import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vitest";

const allowedCode: Record<string, string> = {
  "src/app/main.ts": `import { readFileSync } from "node:fs"; import { find } from "../observation/discovery.ts"; export default [readFileSync, find];`,
  "src/app/page.tsx": `import { Office } from "../ui/office.tsx"; export default Office;`,
  "src/observation/contract.ts": `import { z } from "zod"; export const list = z.string();`,
  "src/observation/discovery.ts": `export { find } from "./factory-discovery/find.ts";`,
  "src/observation/factory-discovery/find.ts": `import { readdir } from "node:fs/promises"; export const find = readdir;`,
  "src/observation/factory-status/snapshot-format.ts": `import type { Snapshot } from "./observed-factory.ts"; export const read = (snapshot: Snapshot) => snapshot;`,
  "src/observation/factory-status/observed-factory.ts": `import { join } from "node:path"; import { list } from "../contract.ts"; export type Snapshot = typeof list; export const path = join;`,
  "src/ui/office.tsx": `import { list } from "../observation/contract.ts"; import { choice } from "./choice-list/choice.ts"; export const Office = [list, choice];`,
  "src/ui/choice-list/choice.ts": "export const choice = 1;",
  "src/ui/choice-list/choice-list-view-model.ts": `import { choice } from "./choice.ts"; export type ChoiceListModel = typeof choice; export const useChoiceList = () => choice;`,
  "src/ui/choice-list/choice-list-view.tsx": `import { useRef } from "react"; import type { ChoiceListModel } from "./choice-list-view-model.ts"; export const ChoiceListView = (list: ChoiceListModel) => useRef(list);`,
  "src/shared/clock.ts": "export const clock = 1;",
  "src/workshop/task-journey.ts": `import { clock } from "../shared/clock.ts"; export const journey = clock;`,
};

/** Проверяет границы в отдельной копии кода, где файлы `changed` заменены или добавлены. */
function checkBoundaries(changed: Record<string, string> = {}): string {
  const folder = mkdtempSync(join(tmpdir(), "context-boundaries-"));
  onTestFinished(() => rmSync(folder, { recursive: true }));
  for (const file of [".dependency-cruiser.js", "package.json", "tsconfig.json"]) {
    copyFileSync(file, join(folder, file));
  }
  symlinkSync(resolve("node_modules"), join(folder, "node_modules"));
  for (const [path, code] of Object.entries({ ...allowedCode, ...changed })) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), code);
  }
  const { stdout, stderr } = spawnSync(
    "node_modules/.bin/depcruise",
    ["src", "--config", ".dependency-cruiser.js"],
    { cwd: folder, encoding: "utf8" },
  );
  return stdout + stderr;
}

test("Разрешённые зависимости проходят проверку", () => {
  expect(checkBoundaries()).toContain("no dependency violations found");
});

test.each([
  [
    "«Цех» зависит от другого контекста",
    "workshop-stands-alone",
    {
      "src/workshop/task-journey.ts": `import { list } from "../observation/contract.ts"; export const journey = list;`,
    },
  ],
  [
    "«Цех» зависит от React",
    "workshop-stands-alone",
    {
      "src/workshop/task-journey.ts": `import { useState } from "react"; export const journey = useState;`,
    },
  ],
  [
    "«Цех» читает файлы",
    "workshop-stands-alone",
    {
      "src/workshop/task-journey.ts": `import { readFile } from "node:fs/promises"; export const journey = readFile;`,
    },
  ],
  [
    "«Интерфейс» читает файлы фабрики сам",
    "factory-files-only-in-observation",
    {
      "src/ui/choice-list/choice.ts": `import { readFile } from "node:fs/promises"; export const choice = readFile;`,
    },
  ],
  [
    "«Интерфейс» берёт у «Наблюдения» не только вид списка",
    "ui-sees-only-contract",
    {
      "src/ui/choice-list/choice.ts": `import { find } from "../../observation/discovery.ts"; export const choice = find;`,
    },
  ],
  [
    "контекст берёт внутренний файл чужого контекста",
    "only-open-files",
    {
      "src/ui/choice-list/choice.ts": `import { find } from "../../observation/factory-discovery/find.ts"; export const choice = find;`,
    },
  ],
  [
    "модель «Наблюдения» читает файлы",
    "observation-model-reads-nothing",
    {
      "src/observation/factory-status/observed-factory.ts": `import { readFile } from "node:fs/promises"; export type Snapshot = typeof readFile;`,
    },
  ],
  [
    "модель «Наблюдения» знает формат фабрики",
    "observation-model-reads-nothing",
    {
      "src/observation/factory-status/observed-factory.ts": `import type { read } from "./snapshot-format.ts"; export type Snapshot = typeof read;`,
      "src/observation/factory-status/snapshot-format.ts": "export const read = 1;",
    },
  ],
  [
    "контекст зависит от папки app",
    "contexts-do-not-know-app",
    {
      "src/app/launch.ts": "export const launch = 1;",
      "src/ui/choice-list/choice.ts": `import { launch } from "../../app/launch.ts"; export const choice = launch;`,
    },
  ],
  [
    "библиотеки нет в package.json",
    "only-listed-libraries",
    {
      "src/ui/choice-list/choice.ts": `import picomatch from "picomatch"; export const choice = picomatch;`,
    },
  ],
  [
    "представление обращается к логике",
    "view-only-shows",
    {
      "src/ui/choice-list/choice-list-view.tsx": `import { choice } from "./choice.ts"; export const ChoiceListView = choice;`,
    },
  ],
  [
    "представление само переводит тексты",
    "view-only-shows",
    {
      "src/ui/choice-list/choice-list-view.tsx": `import { useTranslation } from "react-i18next"; export const ChoiceListView = useTranslation;`,
    },
  ],
  [
    "представление само запускает модель представления",
    "view-gets-model-ready",
    {
      "src/ui/choice-list/choice-list-view.tsx": `import { useChoiceList } from "./choice-list-view-model.ts"; export const ChoiceListView = useChoiceList;`,
    },
  ],
  [
    "модель представления знает о внешнем виде",
    "view-model-without-look",
    {
      "src/ui/choice-list/choice-list-view-model.ts": `import { ChoiceListView } from "./choice-list-view.tsx"; export const useChoiceList = () => ChoiceListView;`,
      "src/ui/choice-list/choice-list-view.tsx": "export const ChoiceListView = 1;",
    },
  ],
  [
    "общий код зависит от контекста",
    "shared-stands-alone",
    {
      "src/shared/clock.ts": `import { choice } from "../ui/choice-list/choice.ts"; export const clock = choice;`,
    },
  ],
  [
    "страница обращается к Node.js через другой файл",
    "page-without-node",
    {
      "src/app/page.tsx": `import { home } from "./connection/home.ts"; export default home;`,
      "src/app/connection/home.ts": `import { homedir } from "node:os"; export const home = homedir;`,
    },
  ],
  [
    "код обращается к файлу, которого нет",
    "only-existing-files",
    {
      "src/workshop/task-journey.ts": `import { gone } from "./gone.ts"; export const journey = gone;`,
    },
  ],
])("Нарушение найдено: %s", (_violation, rule, changed: Record<string, string>) => {
  expect(checkBoundaries(changed)).toContain(rule);
});
