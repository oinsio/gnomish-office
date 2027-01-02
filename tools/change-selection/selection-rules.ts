import { isSpecFile } from "../scenarios/spec-files.ts";

/** Что файл говорит об отборе. */
export type FileRole =
  /** На сценарии не влияет. */
  | "document"
  /** От файла зависит, какие сценарии есть и какие пора выполнять. */
  | "scenarioTexts"
  /** Код фраз. Влияние видно по сценариям, в которых эти фразы есть. */
  | "steps"
  /** Код приложения. Влияние видно по импортам. */
  | "code"
  /** Влияние файла программа не прослеживает. */
  | "unknown";

const documents = [
  /^(?:docs|\.claude|prototypes)\//,
  /^[^/]+\.md$/,
  /^openspec\/changes\/archive\//,
  // Спецификации изменения сюда не входят: незнакомый файл рядом с ними может влиять на сценарии.
  /^openspec\/changes\/[^/]+\/(?!specs\/)/,
];

/** Например: `tests/acceptance/steps/camera.ts`. */
const stepCode = /^tests\/acceptance\/steps\/.+\.ts$/;

/** Тексты берёт весь интерфейс, поэтому импорты связали бы их со всеми возможностями сразу. */
const interfaceTexts = /^src\/ui\/locales\//;

/** Файлы, в которых playwright-bdd ищет код фраз. */
export const stepFiles = "tests/acceptance/**/*.ts";

/** Папка, импорты которой прослеживает программа. */
export const tracedFolder = "src";

// Requirement: tooling/check-layers / Правка документов
/** Единственное место, где записано, как файл влияет на отбор. */
export function roleOf(path: string): FileRole {
  if (isSpecFile(path)) return "scenarioTexts";
  if (documents.some((rule) => rule.test(path))) return "document";
  if (stepCode.test(path)) return "steps";
  if (path.startsWith(`${tracedFolder}/`) && !interfaceTexts.test(path)) return "code";
  return "unknown";
}
