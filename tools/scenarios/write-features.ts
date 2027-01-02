import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { forgetOldResults } from "../browser-results/part-results.ts";
import { readPassed } from "./chosen-scenarios.ts";
import { scenarioNames, toFeatureText } from "./feature-text.ts";
import { readPart, takePart } from "./part.ts";
import { fullName, scenariosOfTask } from "./scenario-selection.ts";
import {
  changesFolder,
  findPossible,
  findRunnable,
  readSpecFiles,
  readSpecifications,
  type Source,
  type Spec,
} from "./spec-files.ts";

const featuresFolder = ".features-gen/features";
/** Изменение, все сценарии которого нужно выполнить, хотя его задачи ещё не отмечены. */
const chosenChange = process.env.CHANGE;
/** Номер задачи этого изменения. Тогда выполняются только её сценарии. */
const chosenTask = process.env.TASK;
/** Сценарии, которые выбрала проверка. Без выбора выполняются все. */
const chosenByCheck = readPassed();

const all = readSpecifications(readSpecFiles());

/** Сценарий и спецификация, в которой он описан. */
type Described = { spec: Spec; scenario: string };

const isChosen = ({ name }: Source) => name === chosenChange;
const isNeededByCheck = ({ spec, scenario }: Described) =>
  chosenByCheck?.has(fullName(spec.capability, scenario)) ?? true;

/** Часть, которую назвал агент. Если её не понять, он видит одну строку без пути по коду. */
function readChosenPart() {
  try {
    return readPart(process.env.PART);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    process.exit(1);
  }
}

/** Сценарии, которые называет задача. Все они должны быть в спецификациях её изменения. */
function readScenariosOfTask(number: string): string[] {
  if (!chosenChange) throw new Error("Вместе с TASK назови изменение: CHANGE=<имя> TASK=<номер>");
  const tasks = readFileSync(join(changesFolder, chosenChange, "tasks.md"), "utf8");
  const named = [...new Set(scenariosOfTask(tasks, number))];
  const known = all.specs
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
  isChosen(spec.source) ? findPossible(spec, all) : findRunnable(spec, all);

/** Сценарии выбранной задачи. В других спецификациях их нет, даже если названия совпали. */
const findOfTask = (spec: Spec, ofTask: string[]): string[] =>
  isChosen(spec.source)
    ? findPossible(spec, all).filter((scenario) => ofTask.includes(scenario))
    : [];

/** Сценарии, которых нет среди выполняемых, остаются в файле с меткой, и Cucumber их пропускает. */
function writeFeature({ source, capability, text }: Spec, executed: string[]) {
  const target = join(featuresFolder, source.name, `${capability}.feature`);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    toFeatureText(capability, text, (scenario) => !executed.includes(scenario)),
  );
}

const part = readChosenPart();
if (part) forgetOldResults(part);
rmSync(featuresFolder, { recursive: true, force: true });
if (chosenChange && !all.specs.some(({ source }) => isChosen(source))) {
  throw new Error(`Изменения «${chosenChange}» нет в папке ${changesFolder}`);
}
const ofTask = chosenTask ? readScenariosOfTask(chosenTask) : undefined;
const needed = all.specs
  .flatMap((spec) =>
    (ofTask ? findOfTask(spec, ofTask) : findWanted(spec)).map((scenario) => ({ spec, scenario })),
  )
  .filter(isNeededByCheck);
const taken = Map.groupBy(part ? takePart(needed, part) : needed, ({ spec }) => spec);
for (const spec of all.specs) {
  writeFeature(
    spec,
    (taken.get(spec) ?? []).map(({ scenario }) => scenario),
  );
}
