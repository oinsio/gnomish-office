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

/** Называет сценарии спецификации, которые сейчас выполнять не нужно. */
type Postponed = (spec: Spec) => string[];

const isChosen = ({ name }: Source) => name === chosenChange;

/** Откладывает сценарии, которые ждут своей задачи. */
const postponeWaiting: Postponed = (spec) => (isChosen(spec.source) ? [] : findWaiting(spec));

/** Откладывает все сценарии проекта, кроме сценариев одной задачи. */
function postponeAllExceptTask(specs: Spec[], number: string): Postponed {
  if (!chosenChange) throw new Error("Вместе с TASK назови изменение: CHANGE=<имя> TASK=<номер>");
  const tasks = readFileSync(join(changesFolder, chosenChange, "tasks.md"), "utf8");
  const named = new Set(scenariosOfTask(tasks, number));
  const known = specs
    .filter(({ source }) => isChosen(source))
    .flatMap(({ text }) => scenarioNames(text));
  const missing = [...named].filter((scenario) => !known.includes(scenario));
  if (missing.length > 0) {
    throw new Error(`Сценариев задачи ${number} нет в изменении: ${missing.join("; ")}`);
  }
  return ({ source, text }) =>
    scenarioNames(text).filter((scenario) => !(isChosen(source) && named.has(scenario)));
}

const excepted = readExcepted();
const isOutsideChange = (capability: string) =>
  chosenCapabilities !== undefined && !chosenCapabilities.includes(capability);

function writeFeature({ source, capability, text }: Spec, postponed: string[]) {
  const isSkipped = (scenario: string) =>
    isOutsideChange(capability) ||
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
const postponedIn = chosenTask ? postponeAllExceptTask(specs, chosenTask) : postponeWaiting;
for (const spec of specs) writeFeature(spec, postponedIn(spec));
