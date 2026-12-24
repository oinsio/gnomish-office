import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { scenarioNames, toFeatureText } from "./feature-text.ts";
import {
  chooseWaiting,
  exceptionsFile,
  fullName,
  readExceptions,
  scenariosOfTask,
} from "./scenario-selection.ts";

const featuresFolder = ".features-gen/features";
const changesFolder = "openspec/changes";
/** Изменение, все сценарии которого нужно выполнить, хотя его задачи ещё не отмечены. */
const chosenChange = process.env.CHANGE;
/** Номер задачи этого изменения. Тогда выполняются только её сценарии. */
const chosenTask = process.env.TASK;

type Source = { name: string; folder: string; tasks?: string | undefined };
type Spec = { source: Source; capability: string; text: string };
/** Называет сценарии спецификации, которые сейчас выполнять не нужно. */
type Postponed = (spec: Spec) => string[];

const readySpecs: Source = { name: "specs", folder: "openspec/specs" };
const isChosen = ({ name }: Source) => name === chosenChange;

const readIfExists = (path: string) => (existsSync(path) ? readFileSync(path, "utf8") : undefined);

// shortcut: изменённое требование выполняется и по старому тексту, переделать, когда первое
// изменение поправит готовую спецификацию.
function findSources(): Source[] {
  const changes = globSync(`${changesFolder}/*/specs`, { exclude: [`${changesFolder}/archive`] });
  return [
    readySpecs,
    ...changes.map((folder) => {
      const change = dirname(folder);
      return { name: basename(change), folder, tasks: readIfExists(join(change, "tasks.md")) };
    }),
  ];
}

const readSpecs = (source: Source): Spec[] =>
  globSync("**/spec.md", { cwd: source.folder }).map((file) => ({
    source,
    capability: dirname(file),
    text: readFileSync(join(source.folder, file), "utf8"),
  }));

/** Откладывает сценарии, которые ждут своей задачи. */
const postponeWaiting: Postponed = ({ source, text }) =>
  source === readySpecs || isChosen(source) ? [] : chooseWaiting(scenarioNames(text), source.tasks);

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

const entries = readExceptions(readIfExists(exceptionsFile) ?? "");
const exceptions = new Set(entries.map(({ scenario }) => scenario));

function writeFeature({ source, capability, text }: Spec, postponed: string[]) {
  const isSkipped = (scenario: string) =>
    postponed.includes(scenario) || exceptions.has(fullName(capability, scenario));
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
