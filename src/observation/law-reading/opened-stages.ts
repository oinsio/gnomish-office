import {
  type Factory,
  type FactoryExecutable,
  factoryKey,
  isSameFactory,
  Knowledge,
} from "../contract.ts";
import {
  type LawFile,
  type LawFileWish,
  type LawText,
  LawTrouble,
  type OpenStage,
  type StageLaws,
} from "../law-contract.ts";
import type { LawSource } from "./law-source.ts";

type FactoryWithClone = { factory: Factory; executable: Pick<FactoryExecutable, "clone"> };

type StageTexts = ReadonlyMap<string, LawText>;

const cloneNotChosen: LawText = {
  state: Knowledge.unknown,
  trouble: { reason: LawTrouble.cloneNotChosen },
};

/** Так приложение различает открытые этапы. Два окна одного закона читают его один раз. */
const stageKey = ({ factory, stage, commit, files }: OpenStage, clone: string) =>
  JSON.stringify([factoryKey(factory), clone, stage, commit, files]);

// Requirement: observation/law-reading / Закон читается, пока открыто окно
/** Читает тексты этапов, окна которых открыты, и помнит их, пока открыто хоть одно окно. */
export function createOpenedStages(source: LawSource, tell: (laws: StageLaws) => void) {
  /** Что прочитано о каждом открытом этапе. Пока Git не ответил, текстов нет. */
  let read = new Map<string, { texts: StageTexts | undefined }>();
  let openStages: readonly OpenStage[] = [];
  let factories: readonly FactoryWithClone[] | undefined;

  const findFactory = (factory: Factory) =>
    factories?.find((known) => isSameFactory(known.factory, factory));

  function textsOf(open: OpenStage): StageTexts | undefined {
    const known = findFactory(open.factory);
    if (!known) return undefined;
    const { clone } = known.executable;
    if (clone === null) return new Map(open.files.map((file) => [file, cloneNotChosen]));
    return read.get(stageKey(open, clone))?.texts;
  }

  const tellAll = () =>
    tell(
      openStages.flatMap((open) => {
        const texts = textsOf(open);
        if (!texts) return [];
        const { factory, stage, commit } = open;
        return [{ factory, stage, commit, texts: Array.from(texts, toMessage) }];
      }),
    );

  async function startReading({ commit, files }: OpenStage, clone: string, key: string) {
    const stage: { texts: StageTexts | undefined } = { texts: undefined };
    read.set(key, stage);
    stage.texts = await source.readTexts({ clone, commit }, files);
    // Пока Git отвечал, окно могли закрыть. Тогда об этапе уже никто не помнит.
    if (read.get(key) === stage) tellAll();
  }

  /** Читает то, что ещё не прочитано, и забывает этапы, окна которых закрыты. */
  function follow() {
    const before = read;
    read = new Map();
    for (const open of openStages) {
      const clone = findFactory(open.factory)?.executable.clone;
      if (!clone) continue;
      const key = stageKey(open, clone);
      const known = before.get(key);
      if (known) read.set(key, known);
      else void startReading(open, clone, key);
    }
    tellAll();
  }

  /** Называет фабрики и их клоны. Вызывается после каждого чтения сведений о фабриках. */
  function followFactories(known: readonly FactoryWithClone[]) {
    factories = known;
    follow();
  }

  /** Называет этапы, окна которых сейчас открыты. */
  function followStages(stages: readonly OpenStage[]) {
    openStages = stages;
    follow();
  }

  /** Файл, который человек открыл по ссылке из текста закона. */
  async function readFile({ factory, commit, path }: LawFileWish): Promise<LawFile> {
    const clone = findFactory(factory)?.executable.clone;
    if (!clone) return { isLaw: false, text: cloneNotChosen };
    return source.readFile({ clone, commit }, path);
  }

  /** Приложение завершается, поэтому Git нужно остановить. */
  function stopPrograms() {
    followStages([]);
    return source.stopAll();
  }

  return { followFactories, followStages, readFile, stopPrograms };
}
export type OpenedStages = ReturnType<typeof createOpenedStages>;

const toMessage = ([file, text]: [string, LawText]) => ({ file, text });
