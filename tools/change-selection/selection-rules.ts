/** Что файл говорит об отборе. */
export type FileRole =
  | { kind: "document" }
  /** Влияние файла не прослеживается, поэтому нужны все сценарии. */
  | { kind: "touchesAll" }
  | { kind: "spec"; capability: string }
  | { kind: "tasks"; change: string }
  /** Влияние видно по импортам. */
  | { kind: "code" };

const specs = [
  /^openspec\/specs\/(?<capability>.+)\/spec\.md$/,
  /^openspec\/changes\/(?!archive\/)[^/]+\/specs\/(?<capability>.+)\/spec\.md$/,
];
const tasks = /^openspec\/changes\/(?!archive\/)(?<change>[^/]+)\/tasks\.md$/;

/** Правка такого файла ни одного сценария не касается. */
const documents = [
  /^(?:docs|\.claude|prototypes)\//,
  /^[^/]+\.md$/,
  /^openspec\/changes\/archive\//,
  // Спецификации изменения сюда не входят: незнакомый файл рядом с ними может влиять на сценарии.
  /^openspec\/changes\/[^/]+\/(?!specs\/)/,
];

/** Правка такого файла может коснуться любого сценария. */
const touchingAll = [
  /^tests\/(?:acceptance|fixtures)\//,
  /^src\/ui\/locales\//,
  /^openspec\/test-exceptions\.md$/,
  /^package(?:-lock)?\.json$/,
  /^[^/]+\.config\.ts$/,
  /^(?:tools|\.githooks)\//,
];

/** Файлы, в которых playwright-bdd ищет код фраз. */
export const stepFiles = "tests/acceptance/**/*.ts";

/** Папка, импорты которой прослеживает программа. */
export const tracedFolder = "src";

const matchesAny = (path: string, rules: RegExp[]) => rules.some((rule) => rule.test(path));

// Requirement: tooling/check-layers / Правка документов
/** Единственное место, где записано, как файл влияет на отбор. Незнакомый файл касается всего. */
export function roleOf(path: string): FileRole {
  const capability = specs.map((rule) => path.match(rule)?.groups?.capability).find(Boolean);
  if (capability) return { kind: "spec", capability };
  const change = path.match(tasks)?.groups?.change;
  if (change) return { kind: "tasks", change };
  if (matchesAny(path, documents)) return { kind: "document" };
  if (matchesAny(path, touchingAll)) return { kind: "touchesAll" };
  return { kind: path.startsWith(`${tracedFolder}/`) ? "code" : "touchesAll" };
}
