import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { scenarioNames, toFeatureText } from "./feature-text.ts";
import { capabilitiesVariable, scenariosOfTask } from "./scenario-selection.ts";
import {
  changesFolder,
  findPossible,
  findRunnable,
  findSources,
  readExcepted,
  readSpecs,
  type Source,
  type Spec,
} from "./spec-files.ts";

const featuresFolder = ".features-gen/features";
/** Изменение, все сценарии которого нужно выполнить, хотя его задачи ещё не отмечены. */
const chosenChange = process.env.CHANGE;
/** Номер задачи этого изменения. Тогда выполняются только её сценарии. */
const chosenTask = process.env.TASK;
/** Возможности, которые связаны с правкой. Без этой переменной выполняются все. */
const chosenCapabilities = process.env[capabilitiesVariable]?.split(" ");

const excepted = readExcepted();

const isChosen = ({ name }: Source) => name === chosenChange;
const isLinkedWithEdit = (capability: string) => chosenCapabilities?.includes(capability) ?? true;

/** Сценарии, которые называет задача. Все они должны быть в спецификациях её изменения. */
function readScenariosOfTask(specs: Spec[], number: string): string[] {
  if (!chosenChange) throw new Error("Вместе с TASK назови изменение: CHANGE=<имя> TASK=<номер>");
  const tasks = readFileSync(join(changesFolder, chosenChange, "tasks.md"), "utf8");
  const named = [...new Set(scenariosOfTask(tasks, number))];
  const known = specs
    .filter(({ source }) => isChosen(source))
    .flatMap(({ text }) => scenarioNames(text));
  const missing = named.filter((scenario) => !known.includes(scenario));
  if (missing.length > 0) {
    throw new Error(`Сценариев задачи ${number} нет в изменении: ${missing.join("; ")}`);
  }
  return named;
}

/** Сценарии, которые нужно выполнить. У выбранного изменения они не ждут своей задачи. */
const findWanted = (spec: Spec): string[] =>
  isChosen(spec.source) ? findPossible(spec, excepted) : findRunnable(spec, excepted);

/** Сценарии выбранной задачи. В других спецификациях их нет, даже если названия совпали. */
const findOfTask = (spec: Spec, ofTask: string[]): string[] =>
  isChosen(spec.source)
    ? findPossible(spec, excepted).filter((scenario) => ofTask.includes(scenario))
    : [];

function writeFeature({ source, capability, text }: Spec, wanted: string[]) {
  const isSkipped = (scenario: string) =>
    !isLinkedWithEdit(capability) || !wanted.includes(scenario);
  const target = join(featuresFolder, source.name, `${capability}.feature`);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, toFeatureText(capability, text, isSkipped));
}

rmSync(featuresFolder, { recursive: true, force: true });
const sources = findSources();
if (chosenChange && !sources.some(isChosen)) {
  throw new Error(`Изменения «${chosenChange}» нет в папке ${changesFolder}`);
}
const specs = sources.flatMap(readSpecs);
if (chosenTask) {
  const ofTask = readScenariosOfTask(specs, chosenTask);
  for (const spec of specs) writeFeature(spec, findOfTask(spec, ofTask));
} else {
  for (const spec of specs) writeFeature(spec, findWanted(spec));
}
