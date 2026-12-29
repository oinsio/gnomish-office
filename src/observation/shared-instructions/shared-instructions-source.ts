import { Knowledge } from "../contract.ts";
import { isTrouble } from "../git/git-trouble.ts";
import type { LawText, SharedFile, SharedInstructions } from "../law-contract.ts";
import type { LawCommit, LawSource } from "../law-reading/law-source.ts";
import { groupByAgent, isRule, knownAgents, searchedPlaces } from "./agent-files.ts";
import { readRuleStart } from "./rule-start.ts";

/** Общая инструкция по её тексту. Начало есть только у правила, и в текст оно не входит. */
function describeFile(path: string, text: LawText): SharedFile {
  if (text.state !== Knowledge.known || !isRule(path)) return { path, text, loadedWith: null };
  const rule = readRuleStart(text.text);
  return { path, text: { ...text, text: rule.text }, loadedWith: rule.loadedWith };
}

// Requirement: observation/shared-instructions / Когда читаются общие инструкции
// Requirement: observation/shared-instructions / Общая инструкция не прочитана
/**
 * Общие инструкции коммита закона. Одним запуском Git приложение узнаёт, какие файлы агентов
 * в нём лежат, а читает их так же, как файл по ссылке. Рабочую папку клона оно не трогает.
 */
export async function readSharedInstructions(
  source: Pick<LawSource, "listFiles" | "readFiles">,
  law: LawCommit,
): Promise<SharedInstructions> {
  const found = await source.listFiles(law, searchedPlaces);
  if (isTrouble(found)) return { state: Knowledge.unknown, trouble: found };
  const groups = groupByAgent(found);
  const paths = groups.flatMap((group) => group.paths);
  const texts = paths.length > 0 ? await source.readFiles(law, paths) : new Map<string, LawText>();
  if (isTrouble(texts)) return { state: Knowledge.unknown, trouble: texts };
  return {
    state: Knowledge.known,
    knownAgents,
    agents: groups.map(({ agent, paths: own }) => ({
      agent,
      files: own.flatMap((path) => {
        const text = texts.get(path);
        return text ? [describeFile(path, text)] : [];
      }),
    })),
  };
}
