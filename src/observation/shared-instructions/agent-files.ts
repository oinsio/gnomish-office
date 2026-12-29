/** Что программа агента читает сама: отдельные файлы и папки, в которых правилом служит каждый файл `.md`. */
type AgentFiles = { agent: string; files: readonly string[]; ruleFolders: readonly string[] };

// Requirement: observation/shared-instructions / Какие файлы считаются общими инструкциями
/**
 * Единственное место, где записано, какие файлы проекта получает каждый агент. Пути считаются
 * от корня проекта. Новый агент добавляется строкой здесь.
 */
const agentFiles: readonly AgentFiles[] = [
  { agent: "claude", files: ["CLAUDE.md", ".claude/CLAUDE.md"], ruleFolders: [".claude/rules/"] },
  { agent: "codex", files: ["AGENTS.md"], ruleFolders: [] },
];

/** Например: .claude/rules/ui/states.md */
const ruleFile = /\.md$/;

const isRuleOf = ({ ruleFolders }: AgentFiles, path: string) =>
  ruleFile.test(path) && ruleFolders.some((folder) => path.startsWith(folder));

/** Агенты, файлы которых приложение знает. */
export const knownAgents = agentFiles.map(({ agent }) => agent);

/** Файлы и папки, в которых приложение ищет общие инструкции. Папка кончается знаком `/`. */
export const searchedPlaces = agentFiles.flatMap(({ files, ruleFolders }) => [
  ...files,
  ...ruleFolders,
]);

/** Правило агента, а не его главный файл. Только правило бывает условным. */
export const isRule = (path: string) => agentFiles.some((agent) => isRuleOf(agent, path));

const byCodeUnits = (first: string, second: string) =>
  first < second ? -1 : Number(first > second);

/** Раскладывает файлы коммита по агентам. Агента, у которого файлов нет, в ответе нет. */
export function groupByAgent(found: readonly string[]): { agent: string; paths: string[] }[] {
  return agentFiles.flatMap((known) => {
    const paths = found
      .filter((path) => known.files.includes(path) || isRuleOf(known, path))
      .sort(byCodeUnits);
    return paths.length > 0 ? [{ agent: known.agent, paths }] : [];
  });
}
