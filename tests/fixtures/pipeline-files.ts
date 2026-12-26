/** Проверка в файле этапа. Ключи названы словами Gnomish Factory. */
export type WrittenCheck = { comment?: string[]; lines: string[] };

/** Файл этапа. Чего в нём нет, того тест не назвал. */
export type WrittenStage = {
  /** `undefined` значит, что исполнитель не назван. */
  executor?: Record<string, string> | undefined;
  advancement?: string | undefined;
  hasDecisions?: boolean;
  checks?: WrittenCheck[];
};

export type WrittenPipeline = {
  /** `undefined` значит, что номер формата не назван. */
  schemaVersion?: string | undefined;
  /** Ветка для новых задач, если настройки её называют. */
  taskBranch?: string;
  /** Предел задач в работе так, как он записан в файле. `undefined` значит, что он не назван. */
  workLimit?: string | undefined;
  /** Названия по порядку. Файлов у них может и не быть. */
  order: string[];
  stages: Map<string, WrittenStage>;
};

const text = (value: string) => JSON.stringify(value);

const describeChecks = (checks: WrittenCheck[]) =>
  checks.flatMap(({ comment = [], lines: [first = "", ...others] }) => [
    ...comment.map((line) => `  # ${line}`),
    `  - ${first}`,
    ...others.map((line) => `    ${line}`),
  ]);

export function stageFile(stage: WrittenStage): string {
  const { executor, advancement = "auto", hasDecisions = false, checks = [] } = stage;
  const executorLines = Object.entries(executor ?? {}).map(
    ([key, value]) => `  ${key}: ${text(value)}`,
  );
  return [
    "purpose: do the work of the stage",
    ...(executor ? ["executor:", ...executorLines] : []),
    "instructions: stages/any/instructions.md",
    ...(checks.length > 0 ? ["verify:", ...describeChecks(checks)] : []),
    `advancement: ${advancement}`,
    ...(hasDecisions ? ["decisions:", "  rulesFile: rules.md"] : []),
    "",
  ].join("\n");
}

const pipelineFile = (order: string[]) =>
  order.length > 0
    ? ["stages:", ...order.map((name) => `  - ${name}`), ""].join("\n")
    : "stages: []\n";

const configFile = ({ schemaVersion, taskBranch, workLimit }: WrittenPipeline) =>
  [
    ...(schemaVersion === undefined ? [] : [`schemaVersion: ${text(schemaVersion)}`]),
    "tracker:",
    "  type: github",
    ...(workLimit === undefined ? [] : [`  wip-limit: ${workLimit}`]),
    ...(taskBranch === undefined
      ? []
      : ["task-branch:", "  base:", `    default: ${text(taskBranch)}`]),
    "",
  ].join("\n");

const simpleStage = (): WrittenStage => ({ executor: { type: "agent-cli" } });

export const simplePipeline = (names: readonly string[]): WrittenPipeline => ({
  schemaVersion: "1",
  order: [...names],
  stages: new Map(names.map((name) => [name, simpleStage()])),
});

/** Файлы конвейера: путь внутри `.gnomish` и содержимое. */
export function pipelineFiles(pipeline: WrittenPipeline): Map<string, string> {
  return new Map([
    ["config.yaml", configFile(pipeline)],
    ["pipeline.yaml", pipelineFile(pipeline.order)],
    ...Array.from(
      pipeline.stages,
      ([name, stage]) => [`stages/${name}/stage.yaml`, stageFile(stage)] as const,
    ),
  ]);
}
