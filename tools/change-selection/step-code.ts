import { globSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { toFeatureText } from "../scenarios/feature-text.ts";
import { fullName } from "../scenarios/scenario-selection.ts";
import { findRunnable, type Spec, type Specifications } from "../scenarios/spec-files.ts";
import { stepFiles } from "./selection-rules.ts";

/** Код одной фразы. `uri` называет файл, в котором он лежит. */
type StepDefinition = {
  uri: string;
  matchStepText: (text: string) => object | undefined;
  matchesKeywordType: (type: string | undefined) => boolean;
};

/** Сценарий, готовый к выполнению. Каждая строка таблицы примеров даёт свой, уже с её значениями. */
type Pickle = { name: string; steps: { text: string; type?: string }[] };

const loadModule = createRequire(import.meta.url);
/**
 * Какой файл отвечает каждой фразе, знает playwright-bdd, но список фраз лежит в его внутренней
 * части. Новая версия может его перенести, поэтому обращается к нему только этот файл. Загружаем эту
 * часть при вызове, а не вместе с файлом, чтобы её пропажа сорвала отбор, а не всю проверку.
 */
const loadInside = (name: string) => createRequire(loadModule.resolve("playwright-bdd"))(name);

/** Сценарии спецификации, которые пора выполнять, в том виде, в каком их выполнит Cucumber. */
function readPickles(spec: Spec, all: Specifications): Pickle[] {
  const { AstBuilder, compile, GherkinClassicTokenMatcher, Parser } =
    loadInside("@cucumber/gherkin");
  const { IdGenerator } = loadInside("@cucumber/messages");
  const runnable = findRunnable(spec, all);
  const newId = IdGenerator.incrementing();
  const parser = new Parser(new AstBuilder(newId), new GherkinClassicTokenMatcher());
  const pickles: Pickle[] = compile(
    parser.parse(toFeatureText(spec.capability, spec.text)),
    spec.capability,
    newId,
  );
  return pickles.filter(({ name }) => runnable.includes(name));
}

/** Код всех фраз проекта. Загруженный файл сам записывает свои фразы в список библиотеки. */
function loadSteps(root: string): StepDefinition[] {
  for (const file of globSync(stepFiles, { cwd: root })) {
    try {
      loadModule(resolve(root, file));
    } catch (error) {
      const [reason] = (error as Error).message.split("\n");
      throw new Error(`не загружается ${file}: ${reason}`);
    }
  }
  return loadInside("./steps/stepRegistry.js").stepDefinitions;
}

// Requirement: tooling/check-layers / Изменён код фраз
/** Полные названия сценариев, в которых есть хотя бы одна фраза из этих файлов. */
export function findScenariosUsing(files: string[], all: Specifications, root = "."): string[] {
  const places = new Set(files.map((file) => realpathSync(join(root, file))));
  const own = loadSteps(root).filter(({ uri }) => places.has(uri));
  const usesOwn = ({ steps }: Pickle) =>
    steps.some(({ text, type }) =>
      own.some((step) => step.matchesKeywordType(type) && step.matchStepText(text)),
    );
  const names = all.specs.flatMap((spec) =>
    readPickles(spec, all)
      .filter(usesOwn)
      .map(({ name }) => fullName(spec.capability, name)),
  );
  return [...new Set(names)];
}
