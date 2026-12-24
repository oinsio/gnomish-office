import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { scenarioNames, toFeatureText } from "./feature-text.ts";
import { chooseWaiting, fullName, readExceptions, scenariosOfTask } from "./scenario-selection.ts";

const featuresFolder = ".features-gen/features";
const exceptionsFile = "openspec/test-exceptions.md";
const changesFolder = "openspec/changes";
/** Изменение, все сценарии которого нужно выполнить, хотя его задачи ещё не отмечены. */
const chosenChange = process.env.CHANGE;
/** Номер задачи этого изменения. Тогда выполняются только её сценарии. */
const chosenTask = process.env.TASK;

type Source = { name: string; folder: string; waitingIn: (scenarios: string[]) => string[] };

type Spec = { source: string; capability: string; text: string; waiting: string[] };

// shortcut: изменённое требование выполняется и по старому тексту, переделать, когда первое
// изменение поправит готовую спецификацию.
function findSources(): Source[] {
  const changes = globSync(`${changesFolder}/*/specs`, { exclude: [`${changesFolder}/archive`] });
  return [
    { name: "specs", folder: "openspec/specs", waitingIn: () => [] },
    ...changes.map((folder) => {
      const change = dirname(folder);
      const name = basename(change);
      const tasksFile = join(change, "tasks.md");
      const tasks = existsSync(tasksFile) ? readFileSync(tasksFile, "utf8") : undefined;
      const waitingIn = (scenarios: string[]) =>
        name === chosenChange ? [] : chooseWaiting(scenarios, tasks);
      return { name, folder, waitingIn };
    }),
  ];
}

/** Оставляет сценарии одной задачи, а все остальные сценарии проекта пропускает. */
function keepOnlyTask(specs: Spec[], number: string): Spec[] {
  if (!chosenChange) throw new Error("Вместе с TASK назови изменение: CHANGE=<имя> TASK=<номер>");
  const tasks = readFileSync(join(changesFolder, chosenChange, "tasks.md"), "utf8");
  const named = new Set(scenariosOfTask(tasks, number));
  const known = specs.flatMap(({ source, text }) =>
    source === chosenChange ? scenarioNames(text) : [],
  );
  const missing = [...named].filter((scenario) => !known.includes(scenario));
  if (missing.length > 0) {
    throw new Error(`Сценариев задачи ${number} нет в изменении: ${missing.join("; ")}`);
  }
  return specs.map((spec) => {
    const isChosen = (scenario: string) => spec.source === chosenChange && named.has(scenario);
    return { ...spec, waiting: scenarioNames(spec.text).filter((name) => !isChosen(name)) };
  });
}

function readSpecs({ name, folder, waitingIn }: Source): Spec[] {
  return globSync("**/spec.md", { cwd: folder }).map((file) => {
    const text = readFileSync(join(folder, file), "utf8");
    const waiting = waitingIn(scenarioNames(text));
    return { source: name, capability: dirname(file), text, waiting };
  });
}

const entries = existsSync(exceptionsFile)
  ? readExceptions(readFileSync(exceptionsFile, "utf8"))
  : [];
const exceptions = new Set(entries.map(({ scenario }) => scenario));

function writeFeature({ source, capability, text, waiting }: Spec) {
  const isSkipped = (scenario: string) =>
    waiting.includes(scenario) || exceptions.has(fullName(capability, scenario));
  const target = join(featuresFolder, source, `${capability}.feature`);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, toFeatureText(capability, text, isSkipped));
}

rmSync(featuresFolder, { recursive: true, force: true });
const sources = findSources();
if (chosenChange && !sources.some(({ name }) => name === chosenChange)) {
  throw new Error(`Изменения «${chosenChange}» нет в папке ${changesFolder}`);
}
const specs = sources.flatMap(readSpecs);
for (const spec of chosenTask ? keepOnlyTask(specs, chosenTask) : specs) writeFeature(spec);
