import { type Factory, type FactoryExecutable, isSameFactory, Knowledge } from "../contract.ts";
import { fileIn } from "../git/git-objects.ts";
import { createGitRepository, type GitRepository } from "../git/git-repository.ts";
import { createGitRuns, type StartGit } from "../git/git-run.ts";
import { isTrouble } from "../git/git-trouble.ts";
import { type LawStage, LawStageTrouble, type LawStageWish } from "../law-contract.ts";
import { stageFolder } from "../pipeline-reading/pipeline-format.ts";
import type { PipelineSource } from "../pipeline-reading/pipeline-source.ts";

type FactoryWithClone = { factory: Factory; executable: Pick<FactoryExecutable, "clone"> };

/** Что нужно знать об этапе: название, коммит и коммит, с которым его сравнивают. */
type AskedStage = Pick<LawStageWish, "commit" | "stage" | "comparedTo">;

const unknown = (trouble: LawStageTrouble): LawStage => ({ state: Knowledge.unknown, trouble });

/** Название пришло со страницы. Перевод строки в нём назвал бы Git ещё один объект. */
const isPossibleStage = (name: string) => !/[\n\r]/.test(name);

/** Есть ли коммит в клоне и совпадает ли в нём папка этапа с папкой в коммите `comparedTo`. */
async function compareFolders(
  repository: GitRepository,
  { commit, stage, comparedTo }: AskedStage,
) {
  const folder = isPossibleStage(stage) ? stageFolder(stage) : undefined;
  const folders = folder ? [fileIn(commit, folder), fileIn(comparedTo, folder)] : [];
  const ids = await repository.findIds([commit, ...folders]);
  if (isTrouble(ids)) return ids;
  const [own, compared] = folders.map((name) => ids.get(name));
  return { hasCommit: ids.has(commit), isSame: own !== undefined && own === compared };
}

// Requirement: ui/stage-window / Выбор строки переключателя
// Requirement: ui/stage-window / Этап такой же, как в законе для новых задач
/** Читает этап из коммита, по которому идёт задача, тем же переводом, что и конвейер. */
export function createLawStages(startGit: StartGit, readPipeline: PipelineSource["read"]) {
  const runs = createGitRuns(startGit);
  let factories: readonly FactoryWithClone[] = [];

  /** Этап из названного коммита клона. */
  async function readFrom(clone: string, asked: AskedStage): Promise<LawStage> {
    const folders = await compareFolders(createGitRepository(runs, clone), asked);
    if (isTrouble(folders)) return unknown(folders);
    if (!folders.hasCommit) return unknown({ reason: LawStageTrouble.commitMissing });
    const read = await readPipeline(clone, asked.commit);
    if (isTrouble(read)) return unknown(read);
    const stage = read.pipeline.stages.find(({ name }) => name === asked.stage) ?? null;
    return { state: Knowledge.known, stage, isSame: folders.isSame };
  }

  /** Этап, о котором просит страница. Фабрика названа снаружи, поэтому сначала ищется её клон. */
  async function read({ factory, ...asked }: LawStageWish): Promise<LawStage> {
    const known = factories.find((found) => isSameFactory(found.factory, factory));
    const clone = known?.executable.clone;
    return clone ? readFrom(clone, asked) : unknown({ reason: LawStageTrouble.cloneNotChosen });
  }

  /** Называет фабрики и их клоны. Вызывается после каждого чтения сведений о фабриках. */
  function followFactories(known: readonly FactoryWithClone[]) {
    factories = known;
  }

  return { followFactories, read, stopPrograms: runs.stopAll };
}
export type LawStages = ReturnType<typeof createLawStages>;
