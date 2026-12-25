import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { scenarioNames, toFeatureText } from "./feature-text.ts";
import { capabilitiesVariable, fullName, scenariosOfTask } from "./scenario-selection.ts";
import {
  changesFolder,
  findSources,
  findWaiting,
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

/** Сценарии, которые сейчас выполнять рано. У выбранного изменения таких нет. */
const findPostponed = (spec: Spec): string[] => (isChosen(spec.source) ? [] : findWaiting(spec));

/** Все сценарии спецификации, кроме сценариев выбранной задачи. */
const findOutsideTask = ({ source, text }: Spec, ofTask: string[]): string[] =>
  scenarioNames(text).filter((scenario) => !(isChosen(source) && ofTask.includes(scenario)));

function writeFeature({ source, capability, text }: Spec, postponed: string[]) {
  const isSkipped = (scenario: string) =>
    !isLinkedWithEdit(capability) ||
    postponed.includes(scenario) ||
    excepted.has(fullName(capability, scenario));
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
  for (const spec of specs) writeFeature(spec, findOutsideTask(spec, ofTask));
} else {
  for (const spec of specs) writeFeature(spec, findPostponed(spec));
}
