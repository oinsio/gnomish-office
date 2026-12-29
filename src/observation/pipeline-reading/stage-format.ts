import { z } from "zod";
import {
  type Arbiter,
  type Check,
  CheckKind,
  createCheck,
  ExecutorKind,
  type Judgement,
  type LawSetting,
  type Stage,
} from "../../workshop/pipeline.ts";
import { CheckWord, SeverityWord } from "../factory-words/factory-words.ts";
import {
  executorSchema,
  innerExecutorSchema,
  translateExecutor,
  understoodInExecutor,
  type WrittenExecutor,
  wordSchema,
} from "./executor-format.ts";
import { readItemSettings, readLawSettings } from "./law-settings.ts";
import { parseYaml, readCommentsAbove } from "./yaml-text.ts";

const AdvancementWord = { auto: "auto", manual: "manual" } as const;

/** Слова фабрики о видах проверки. Проверки командой здесь нет, потому что она записана иначе. */
const checkKindByWord = new Map<string, CheckKind>([
  [CheckWord.judge, CheckKind.judgement],
  [CheckWord.builtin, CheckKind.builtIn],
  [CheckWord.external, CheckKind.external],
]);
const commandCheck = { kind: CheckKind.command, kindWord: CheckWord.command, givenName: null };
/** У проверки отдельным исполнителем вида нет, вместо него стоит ключ с этим именем. */
const separateCheck = { kind: CheckKind.separate, kindWord: "executor", command: null };

/** Предел или число голосов. Записанное неверно считается не названным. */
const countSchema = z.number().int().positive().nullable().catch(null).default(null);

const severitySchema = z.enum(SeverityWord).nullish();
const commandCheckSchema = z.object({
  type: z.literal(CheckWord.command),
  command: z.string(),
  severity: severitySchema,
});
/** Всё, что записано рядом, остаётся, потому что судья читается ещё и по своей схеме. */
const kindCheckSchema = z.looseObject({
  type: z.string().refine((word) => word !== CheckWord.command),
  name: z.string().nullish(),
  checkId: z.string().nullish(),
  severity: severitySchema,
});
const separateCheckSchema = z.object({
  type: z.undefined().optional(),
  executor: z.string(),
  severity: severitySchema,
});
const checkSchema = z.union([commandCheckSchema, kindCheckSchema, separateCheckSchema]);
type WrittenCheck = z.infer<typeof checkSchema>;
type CommandCheck = z.infer<typeof commandCheckSchema>;
type KindCheck = z.infer<typeof kindCheckSchema>;

const isByCommand = (written: CommandCheck | KindCheck): written is CommandCheck =>
  written.type === CheckWord.command;

const judgementSchema = z.object({
  executor: innerExecutorSchema,
  model: wordSchema,
  votes: countSchema,
  criteriaFile: wordSchema,
});

const arbiterSchema = z.object({
  executor: innerExecutorSchema,
  maxDecisions: countSchema,
  rulesFile: wordSchema,
});

const stageSchema = z.object({
  purpose: wordSchema,
  executor: executorSchema,
  instructions: wordSchema,
  autonomy: z.object({ attemptLimit: countSchema }).nullable().catch(null).default(null),
  advancement: z.enum(AdvancementWord),
  verify: z.array(checkSchema).nullish(),
  decisions: z.unknown().optional(),
});
type WrittenStage = z.infer<typeof stageSchema>;

/** Блоки файла, у которых есть своё место в описании этапа. */
const Block = { executor: "executor", checks: "verify", arbiter: "decisions" } as const;

/** Названия записей, которые приложение поняло. */
const understoodIn = (read: Record<string, unknown>) =>
  Object.keys(read).filter((name) => (read[name] ?? null) !== null);

const leaveOut = (settings: readonly LawSetting[], names: readonly string[]) =>
  settings.filter(({ name }) => !names.includes(name));

/** Например: `executor.` */
const prefixOf = (block: string) => `${block}.`;

/** Настройка без названия блока, если она из него. */
const withoutBlock = (block: string, setting: LawSetting): LawSetting =>
  setting.name.startsWith(prefixOf(block))
    ? { ...setting, name: setting.name.slice(prefixOf(block).length) }
    : setting;

/** Настройки одного блока. Название блока в них не повторяется. */
const settingsIn = (block: string, settings: readonly LawSetting[]) =>
  settings
    .filter(({ name }) => name.startsWith(prefixOf(block)))
    .map((setting) => withoutBlock(block, setting));

/** Настройки оценки или выбора вместе с настройками того, кто их ведёт. */
function settingsWithExecutor(
  settings: readonly LawSetting[],
  executor: WrittenExecutor | null,
  understood: readonly string[],
): LawSetting[] {
  if (!executor) return leaveOut(settings, understood);
  const inExecutor = understoodInExecutor(executor).map((name) => prefixOf(Block.executor) + name);
  return leaveOut(settings, [...understood, ...inExecutor]).map((setting) =>
    withoutBlock(Block.executor, setting),
  );
}

type CheckText = { comment: string | null; settings: LawSetting[] };

/** Как судья ведёт оценку. В прежнем виде закона блока исполнителя нет, а модель стоит рядом. */
function translateJudgement(written: KindCheck, settings: readonly LawSetting[]) {
  const { executor, model, votes, criteriaFile } = judgementSchema.parse(written);
  const isOldForm = !(Block.executor in written);
  const judgement: Judgement = {
    executor: isOldForm
      ? { kind: ExecutorKind.agent, name: null, model }
      : ((executor && translateExecutor(executor)) ?? null),
    votes,
    criteriaPath: criteriaFile,
  };
  const understood = understoodIn({ votes, criteriaFile, model: isOldForm ? model : null });
  return { judgement, settings: settingsWithExecutor(settings, executor, understood) };
}

/** Проверка, вид которой назван словом фабрики. Незнакомое слово тоже подходит. */
function translateKindCheck(written: KindCheck, settings: readonly LawSetting[]) {
  const { type, severity, name, checkId } = written;
  const kind = checkKindByWord.get(type) ?? null;
  const understood = understoodIn({ type, severity, name, checkId: name ? null : checkId });
  const others = leaveOut(settings, understood);
  return {
    kind,
    kindWord: type,
    givenName: name ?? checkId ?? null,
    command: null,
    ...(kind === CheckKind.judgement
      ? translateJudgement(written, others)
      : { judgement: null, settings: others }),
  };
}

// Requirement: observation/pipeline-reading / Что известно о проверке
function translateCheck(written: WrittenCheck, { comment, settings }: CheckText): Check {
  const shared = { comment, isAdvisory: written.severity === SeverityWord.advisory };
  const plain = { judgement: null, settings: leaveOut(settings, understoodIn(written)) };
  if (written.type === undefined) {
    return createCheck({ ...shared, ...plain, ...separateCheck, givenName: written.executor });
  }
  if (isByCommand(written)) {
    return createCheck({ ...shared, ...plain, ...commandCheck, command: written.command });
  }
  return createCheck({ ...shared, ...translateKindCheck(written, settings) });
}

function translateArbiter(written: unknown, settings: readonly LawSetting[]): Arbiter {
  const read = arbiterSchema.safeParse(written).data;
  const { executor = null, maxDecisions = null, rulesFile = null } = read ?? {};
  return {
    executor: (executor && translateExecutor(executor)) ?? null,
    decisionLimit: maxDecisions,
    rulesPath: rulesFile,
    settings: settingsWithExecutor(settings, executor, understoodIn({ maxDecisions, rulesFile })),
  };
}

/** Настройки самого этапа. Среди них всегда есть способ перехода к следующему этапу. */
function stageSettings(
  all: readonly LawSetting[],
  { purpose, instructions, autonomy }: WrittenStage,
) {
  const blocks: readonly string[] = Object.values(Block);
  const own = all.filter(({ name }) => !blocks.includes(name.split(".")[0] ?? ""));
  const attemptLimit = autonomy?.attemptLimit ?? null;
  return leaveOut(
    own,
    understoodIn({ purpose, instructions, "autonomy.attemptLimit": attemptLimit }),
  );
}

// Requirement: observation/pipeline-reading / Что известно об этапе
/** Этап из текста его файла. Если файл записан с ошибкой, возвращает `undefined`. */
export function translateStage(name: string, text: string): Stage | undefined {
  const written = stageSchema.safeParse(parseYaml(text)).data;
  const executor = written && translateExecutor(written.executor);
  if (!executor) return undefined;
  const comments = readCommentsAbove(text, Block.checks);
  const checkSettings = readItemSettings(text, Block.checks);
  const settings = readLawSettings(text);
  const { purpose, instructions, autonomy, verify, decisions, advancement } = written;
  return {
    name,
    purpose,
    executor,
    executorSettings: leaveOut(
      settingsIn(Block.executor, settings),
      understoodInExecutor(written.executor),
    ),
    attemptLimit: autonomy?.attemptLimit ?? null,
    instructionsPath: instructions,
    checks: (verify ?? []).map((check, place) =>
      translateCheck(check, {
        comment: comments[place] ?? null,
        settings: checkSettings[place] ?? [],
      }),
    ),
    arbiter:
      (decisions ?? null) === null
        ? null
        : translateArbiter(decisions, settingsIn(Block.arbiter, settings)),
    hasCheckpoint: advancement === AdvancementWord.manual,
    settings: stageSettings(settings, written),
  };
}
