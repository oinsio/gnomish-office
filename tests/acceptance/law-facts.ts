import { expect } from "@playwright/test";
import {
  type LawText,
  type StageLaws,
  stageLawsSchema,
} from "../../src/observation/law-contract.ts";
import type { PipelineFacts } from "./pipeline-facts.ts";
import type { ReceivedMessages } from "./received-messages.ts";
import type { NamedStage } from "./scenario-test.ts";
import { usualWaitMs } from "./usual-wait.ts";

type StageLaw = StageLaws[number];

/** Текст файла, который есть только в рабочей папке клона. */
export const textWithoutCommit = "Черновик, который не попал в коммит";

/** Причины словами сценариев. */
const reasonNames: Record<string, string> = {
  fileMissing: "файла нет",
  outsideLaw: "путь выходит из папки закона",
  notText: "файл не текст",
  tooLarge: "файл слишком велик",
  gitFailed: "Git отказал",
};

/** То, что приложение прислало странице о тексте закона. Файла может не называть сам этап. */
type KnownText = { text: LawText | undefined };

/** Тексты закона, которые приложение прислало открытой странице. */
export function createLawFacts(messages: ReceivedMessages, pipelineFacts: PipelineFacts) {
  /** Последнее, что страница узнала о текстах этого этапа. */
  async function readLaw({ stage, project }: NamedStage): Promise<StageLaw | undefined> {
    const laws = (await messages.all()).flatMap((message) => {
      const parsed = stageLawsSchema.safeParse(JSON.parse(message));
      return parsed.success ? parsed.data : [];
    });
    return laws.findLast((law) => law.stage === stage && law.factory.project === project);
  }

  async function textFrom(named: NamedStage, file: string | null | undefined): Promise<KnownText> {
    if (!file) return { text: undefined };
    await expect
      .poll(async () => Boolean(await readLaw(named)), { timeout: usualWaitMs })
      .toBe(true);
    const text = (await readLaw(named))?.texts.find((about) => about.file === file)?.text;
    if (!text) throw new Error(`О файле ${file} этапа ${named.stage} ничего не прислано`);
    return { text };
  }

  const instructions = async (named: NamedStage) =>
    textFrom(named, (await pipelineFacts.stage(named.project, named.stage)).instructionsPath);

  const criteria = async (named: NamedStage, check: string) =>
    textFrom(
      named,
      (await pipelineFacts.check(named.project, named.stage, check)).judgement?.criteriaPath,
    );

  const rules = async (named: NamedStage) =>
    textFrom(named, (await pipelineFacts.stage(named.project, named.stage)).arbiter?.rulesPath);

  return { instructions, criteria, rules };
}
export type LawFacts = ReturnType<typeof createLawFacts>;

/** Причина, по которой текст неизвестен, словами сценария. */
export function nameReason({ text }: KnownText): string | undefined {
  if (!text) return "файл не назван";
  return text.state === "unknown"
    ? (reasonNames[text.trouble.reason] ?? text.trouble.reason)
    : undefined;
}

/** Прочитанный текст и пути, которые ведут из него к файлам. */
export function knownText({ text }: KnownText) {
  if (text?.state === "known") return text;
  throw new Error(`Текст закона неизвестен: ${JSON.stringify(text)}`);
}
