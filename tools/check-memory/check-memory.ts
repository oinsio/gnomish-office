import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { askGit } from "../change-selection/run-program.ts";
import { type Check, runInOrder } from "../run-checks.ts";
import { readFingerprint } from "./project-fingerprint.ts";

/** Возможности, сценарии которых нужны. Если нужны все, списка нет. */
type Capabilities = string[] | undefined;

const passedCheck = z.object({
  fingerprint: z.string(),
  capabilities: z.array(z.string()).optional(),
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
 * `CHANGE` просит другой набор сценариев.
 */
function identifyCheck(): string | undefined {
  if (process.env.CHANGE) return undefined;
  try {
    return readFingerprint();
  } catch {
    return undefined;
  }
}

const coversAll = (checked: Capabilities, needed: Capabilities) =>
  !checked || (needed?.every((capability) => checked.includes(capability)) ?? false);

// Requirement: tooling/check-memory / Проверенное не проверяется снова
/** Прошли ли эти же файлы проверку, в которой были все нужные сценарии. */
export function hasPassed(needed: Capabilities): boolean {
  const passed = recall();
  return (
    passed !== undefined &&
    passed.fingerprint === identifyCheck() &&
    coversAll(passed.capabilities, needed)
  );
}

// Requirement: tooling/check-memory / Запоминается только успех
/** Выполняет проверки и запоминает успех, если файлы за это время не изменились. */
export async function runAndRemember(groups: Check[][], capabilities?: string[]): Promise<void> {
  const fingerprint = identifyCheck();
  if (fingerprint) forget();
  const passed = await runInOrder(groups);
  if (passed && fingerprint && fingerprint === identifyCheck()) {
    remember({ fingerprint, capabilities });
  }
}
