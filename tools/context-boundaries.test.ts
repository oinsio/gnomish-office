import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { writeFiles } from "../tests/fixtures/write-files.ts";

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
  "src/scene/roles.ts": `export const PropRole = { bench: "bench" } as const;`,
  "src/scene/scene-order.ts": `export const Daytime = { day: "day" } as const;`,
  "src/scene/workshop-scene.ts": `export { draw } from "./drawing/draw.ts";`,
  "src/scene/plan/floor-plan.ts": `import { clock } from "../../shared/clock.ts"; import { journey } from "../../workshop/task-journey.ts"; import { PropRole } from "../roles.ts"; export const plan = [clock, journey, PropRole];`,
  "src/scene/movement/staging.ts": `import { clock } from "../../shared/clock.ts"; import { journey } from "../../workshop/task-journey.ts"; import { plan } from "../plan/floor-plan.ts"; import { PropRole } from "../roles.ts"; export const staging = [clock, journey, plan, PropRole];`,
  "src/scene/look/scene-look.ts": `import { Daytime } from "../scene-order.ts"; export const look = Daytime;`,
  "src/scene/catalog/model-catalog.ts": `import { z } from "zod"; import bench from "../model-sets/gnomes/bench.glb"; import { PropRole } from "../roles.ts"; export const catalog = [z, bench, PropRole];`,
  "src/scene/model-sets/gnomes/bench.glb": "",
  "src/scene/drawing/draw.ts": `import { Scene } from "three"; import { catalog } from "../catalog/model-catalog.ts"; import { look } from "../look/scene-look.ts"; import { plan } from "../plan/floor-plan.ts"; export const draw = [Scene, catalog, look, plan];`,
  "src/shared/clock.ts": "export const clock = 1;",
  "src/tracker/task-link.ts": `import { readAddress } from "./github/task-link.ts"; export const link = readAddress;`,
  "src/tracker/github/task-link.ts": "export const readAddress = 1;",
  "src/workshop/task-journey.ts": `import { clock } from "../shared/clock.ts"; export const journey = clock;`,
  "models/build/build.ts": `import { readFileSync } from "node:fs"; export const build = readFileSync;`,
};

/** Проверяет границы в отдельной копии кода, где файлы `changed` заменены или добавлены. */
function checkBoundaries(changed: Record<string, string> = {}): string {
  const folder = mkdtempSync(join(tmpdir(), "context-boundaries-"));
  onTestFinished(() => rmSync(folder, { recursive: true }));
  for (const file of [".dependency-cruiser.js", "package.json", "tsconfig.json"]) {
    copyFileSync(file, join(folder, file));
  }
  symlinkSync(resolve("node_modules"), join(folder, "node_modules"));
  writeFiles(folder, Object.entries({ ...allowedCode, ...changed }));
  const { stdout, stderr } = spawnSync(
    "node_modules/.bin/depcruise",
    ["src", "models", "--config", ".dependency-cruiser.js"],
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
    "«Трекер» зависит от сцены",
    "tracker-stands-alone",
    {
      "src/tracker/task-link.ts": `import { PropRole } from "../scene/roles.ts"; export const link = PropRole;`,
    },
  ],
  [
    "контекст берёт адаптер трекера в обход его открытого файла",
    "only-open-files",
    {
      "src/ui/choice-list/choice.ts": `import { readAddress } from "../../tracker/github/task-link.ts"; export const choice = readAddress;`,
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
    "«Интерфейс» рисует сам",
    "three-only-in-drawing",
    {
      "src/ui/choice-list/choice.ts": `import { Scene } from "three"; export const choice = Scene;`,
    },
  ],
  [
    "план знает библиотеку рисования",
    "three-only-in-drawing",
    {
      "src/scene/plan/floor-plan.ts": `import type { Vector3 } from "three"; export type Plan = Vector3;`,
    },
  ],
  [
    "план знает оформление",
    "scene-plan-stands-alone",
    {
      "src/scene/plan/floor-plan.ts": `import { look } from "../look/scene-look.ts"; export const plan = look;`,
    },
  ],
  [
    "план достаёт рисование через открытый файл",
    "scene-plan-stands-alone",
    {
      "src/scene/drawing/draw.ts": "export const draw = 1;",
      "src/scene/plan/floor-plan.ts": `import { draw } from "../workshop-scene.ts"; export const plan = draw;`,
    },
  ],
  [
    "Движение знает библиотеку трёхмерной графики",
    "scene-movement-stands-alone",
    {
      "src/scene/movement/staging.ts": `import type { Vector3 } from "three"; export type Staging = Vector3;`,
    },
  ],
  [
    "Движение зависит от оформления",
    "scene-movement-stands-alone",
    {
      "src/scene/movement/staging.ts": `import { look } from "../look/scene-look.ts"; export const staging = look;`,
    },
  ],
  [
    "Движение зависит от каталога моделей",
    "scene-movement-stands-alone",
    {
      "src/scene/movement/staging.ts": `import { catalog } from "../catalog/model-catalog.ts"; export const staging = catalog;`,
    },
  ],
  [
    "План зависит от движения",
    "scene-plan-stands-alone",
    {
      "src/scene/movement/staging.ts": "export const staging = 1;",
      "src/scene/plan/floor-plan.ts": `import { staging } from "../movement/staging.ts"; export const plan = staging;`,
    },
  ],
  [
    "оформление знает каталог",
    "scene-look-stands-alone",
    {
      "src/scene/look/scene-look.ts": `import { catalog } from "../catalog/model-catalog.ts"; export const look = catalog;`,
    },
  ],
  [
    "каталог знает план",
    "scene-catalog-stands-alone",
    {
      "src/scene/catalog/model-catalog.ts": `import { plan } from "../plan/floor-plan.ts"; export const catalog = plan;`,
    },
  ],
  [
    "рисование само называет файл модели",
    "model-files-only-in-catalog",
    {
      "src/scene/drawing/draw.ts": `import bench from "../model-sets/gnomes/bench.glb"; export const draw = bench;`,
    },
  ],
  [
    "приложение обращается к сборке моделей",
    "app-without-model-build",
    {
      "src/scene/catalog/model-catalog.ts": `import { build } from "../../../models/build/build.ts"; export const catalog = build;`,
    },
  ],
  [
    "сборка моделей обращается к приложению",
    "model-build-without-app",
    {
      "models/build/build.ts": `import { plan } from "../../src/scene/plan/floor-plan.ts"; export const build = plan;`,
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
