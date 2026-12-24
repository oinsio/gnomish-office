import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { scenarioNames, toFeatureText } from "./feature-text.ts";
import { chooseWaiting, fullName, readExceptions } from "./scenario-selection.ts";

const featuresFolder = ".features-gen/features";
const exceptionsFile = "openspec/test-exceptions.md";
const changesFolder = "openspec/changes";
/** Изменение, все сценарии которого нужно выполнить, хотя его задачи ещё не отмечены. */
const chosenChange = process.env.CHANGE;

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
for (const spec of sources.flatMap(readSpecs)) writeFeature(spec);
