import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { askGit } from "../change-selection/run-program.ts";
import { type Check, runInOrder } from "../run-checks.ts";
import {
  allScenarios,
  type NeededScenarios,
  passToBrowser,
} from "../scenarios/chosen-scenarios.ts";
import { readFingerprint } from "./project-fingerprint.ts";

const passedCheck = z.object({
  fingerprint: z.string(),
  scenarios: z.union([z.literal(allScenarios), z.array(z.string())]),
});
type PassedCheck = z.infer<typeof passedCheck>;

/** У каждой рабочей копии своя служебная папка Git, и в репозиторий она не попадает. */
const findMemoryFile = () => askGit("rev-parse", "--git-path", "passed-check.json").trim();

/** Прошлая проверка. Если памяти нет или она испорчена, проверка просто выполнится ещё раз. */
function recall(): PassedCheck | undefined {
  try {
    return passedCheck.parse(JSON.parse(readFileSync(findMemoryFile(), "utf8")));
  } catch {
    return undefined;
  }
}

const remember = (passed: PassedCheck) => writeFileSync(findMemoryFile(), JSON.stringify(passed));
const forget = () => rmSync(findMemoryFile(), { force: true });

/**
 * Отпечаток файлов, по которому можно узнать проверку. Его нет вне хранилища Git и тогда, когда
 * `CHANGE` или `PART` просит другой набор сценариев.
 */
function identifyCheck(): string | undefined {
  if (process.env.CHANGE || process.env.PART) return undefined;
  try {
    return readFingerprint();
  } catch {
    return undefined;
  }
}

function coversAll(checked: NeededScenarios, needed: NeededScenarios): boolean {
  if (checked === allScenarios) return true;
  if (needed === allScenarios) return false;
  return new Set(needed).isSubsetOf(new Set(checked));
}

export const alreadyPassedText =
  "Эти файлы уже прошли проверку, поэтому она не повторяется. Проверить всё заново: npm run check:full\n";

// Requirement: tooling/check-memory / Проверенное не проверяется снова
/** Прошли ли эти же файлы проверку, в которой были все нужные сценарии. */
export function hasPassed(needed: NeededScenarios): boolean {
  const passed = recall();
  return (
    passed !== undefined &&
    passed.fingerprint === identifyCheck() &&
    coversAll(passed.scenarios, needed)
  );
}

// Requirement: tooling/check-memory / Запоминается только успех
/**
 * Выполняет проверки и запоминает успех, если файлы за это время не изменились. Браузер получает
 * только нужные сценарии.
 */
export async function runAndRemember(groups: Check[][], needed: NeededScenarios): Promise<void> {
  const fingerprint = identifyCheck();
  if (fingerprint) forget();
  if (needed !== allScenarios) passToBrowser(needed);
  const passed = await runInOrder(groups);
  if (passed && fingerprint && fingerprint === identifyCheck()) {
    remember({ fingerprint, scenarios: needed });
  }
}
