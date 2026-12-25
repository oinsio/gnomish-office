import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { parseSync } from "vite";
import { askProgram } from "./run-program.ts";
import { tracedFolder } from "./selection-rules.ts";

/** Каждый файл и те, кто берёт его напрямую. */
export type ImportGraph = ReadonlyMap<string, readonly string[]>;

type CruiseReport = { modules: { source: string; dependencies: { resolved: string }[] }[] };

const parsedForms = new Set([".ts", ".tsx", ".js"]);

/** Переворачивает список импортов: у файла вместо того, что берёт он, стоит то, кто берёт его. */
export function createImportGraph(imports: ReadonlyMap<string, readonly string[]>): ImportGraph {
  const graph = new Map([...imports.keys()].map((file) => [file, [] as string[]]));
  for (const [file, taken] of imports) {
    for (const each of taken) graph.get(each)?.push(file);
  }
  return graph;
}

/** Dependency-cruiser молча пропускает импорты, которые не смог прочитать, поэтому ошибку ищем сами. */
function checkSyntax(file: string) {
  const [error] = parseSync(file, readFileSync(file, "utf8")).errors;
  if (error) throw new Error(`в ${file} не читаются импорты: ${error.message}`);
}

/** Строит граф импортов по настройкам, по которым проверяются границы контекстов. */
export function readImportGraph(): ImportGraph {
  const words = [tracedFolder, "--config", ".dependency-cruiser.js", "--output-type", "json"];
  const { modules }: CruiseReport = JSON.parse(askProgram("depcruise", words));
  const own = modules.filter(({ source }) => source.startsWith(`${tracedFolder}/`));
  for (const { source } of own) if (parsedForms.has(extname(source))) checkSyntax(source);
  return createImportGraph(
    new Map(
      own.map(({ source, dependencies }) => [source, dependencies.map(({ resolved }) => resolved)]),
    ),
  );
}

/** Сам файл и все, кто зависит от него напрямую или через другие файлы. */
export function withDependents(graph: ImportGraph, changed: string): Set<string> {
  const found = new Set([changed]);
  // Множество растёт во время обхода, и новые файлы тоже попадают в него.
  for (const file of found) for (const dependent of graph.get(file) ?? []) found.add(dependent);
  return found;
}
