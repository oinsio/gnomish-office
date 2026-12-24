import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { scenarioNames, toFeatureText } from "./feature-text.ts";
import { chooseWaiting, readExceptions } from "./scenario-selection.ts";

const featuresFolder = ".features-gen/features";
const exceptionsFile = "openspec/test-exceptions.md";
const changesFolder = "openspec/changes";
/** Изменение, все сценарии которого нужно выполнить, хотя его задачи ещё не отмечены. */
const chosenChange = process.env.CHANGE;

type Source = { name: string; folder: string; waitingIn: (scenarios: string[]) => string[] };

// shortcut: изменённое требование выполняется и по старому тексту, переделать, когда первое
// изменение поправит готовую спецификацию.
function findSources(): Source[] {
  const changes = globSync(`${changesFolder}/*/specs`, { exclude: [`${changesFolder}/archive`] });
  return [
    { name: "specs", folder: "openspec/specs", waitingIn: () => [] },
    ...changes.map((folder) => {
      const change = dirname(folder);
      const name = change.slice(changesFolder.length + 1);
      const tasks = readFileSync(join(change, "tasks.md"), "utf8");
      const waitingIn = (scenarios: string[]) =>
        name === chosenChange ? [] : chooseWaiting(scenarios, tasks);
      return { name, folder, waitingIn };
    }),
  ];
}

const exceptions = new Set(
  existsSync(exceptionsFile) ? readExceptions(readFileSync(exceptionsFile, "utf8")) : [],
);
const known = new Set<string>();

function writeFeature({ name, folder, waitingIn }: Source, file: string) {
  const capability = dirname(file);
  const spec = readFileSync(join(folder, file), "utf8");
  const scenarios = scenarioNames(spec);
  const waiting = waitingIn(scenarios);
  const fullName = (scenario: string) => `${capability} / ${scenario}`;
  for (const scenario of scenarios) known.add(fullName(scenario));
  const isSkipped = (scenario: string) =>
    waiting.includes(scenario) || exceptions.has(fullName(scenario));
  const target = join(featuresFolder, name, `${capability}.feature`);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, toFeatureText(capability, spec, isSkipped));
}

rmSync(featuresFolder, { recursive: true, force: true });
const sources = findSources();
if (chosenChange && !sources.some(({ name }) => name === chosenChange)) {
  throw new Error(`Изменения «${chosenChange}» нет в папке ${changesFolder}`);
}
for (const source of sources) {
  for (const file of globSync("**/spec.md", { cwd: source.folder })) writeFeature(source, file);
}
const unknown = [...exceptions].filter((scenario) => !known.has(scenario));
if (unknown.length > 0) {
  throw new Error(`${exceptionsFile} называет сценарии, которых нет: ${unknown.join("; ")}`);
}
