import type { Pipeline } from "../../workshop/pipeline.ts";
import type { WorkLimit } from "../../workshop/work-limit.ts";
import { late } from "../folder-reading/deadline.ts";
import { limitReading } from "../folder-reading/limited-reading.ts";
import { PipelineTrouble } from "../pipeline-contract.ts";
import { createGitRepository, type GitRepository } from "./git-repository.ts";
import { createGitRuns, gitLimitMs, type StartGit } from "./git-run.ts";
import {
  configPath,
  pipelinePath,
  readNewTaskBranch,
  readStageNames,
  readWorkLimit,
  stagePath,
  translateStages,
} from "./pipeline-format.ts";
import { isTrouble } from "./pipeline-knowledge.ts";

type GitAccess = {
  startGit: StartGit;
  hasRepository: (clone: string) => Promise<boolean>;
};

/** Конвейер, предел задач в работе и коммит, из которого они прочитаны целиком. */
export type ReadPipeline = {
  pipeline: Pipeline;
  workLimit: WorkLimit;
  commit: string;
  committedAt: string;
};

/** Конвейер и предел, как они записаны в файлах этого коммита. */
async function readWritten(
  repository: GitRepository,
  commit: string,
): Promise<Pick<ReadPipeline, "pipeline" | "workLimit"> | PipelineTrouble> {
  const files = await repository.readFiles(commit, [configPath, pipelinePath]);
  if (isTrouble(files)) return files;
  const config = files.get(configPath);
  const names = readStageNames({ config, pipeline: files.get(pipelinePath) });
  if (isTrouble(names)) return names;
  const workLimit = readWorkLimit(config);
  if (isTrouble(workLimit)) return workLimit;
  const texts = await repository.readFiles(commit, names.map(stagePath));
  if (isTrouble(texts)) return texts;
  const pipeline = translateStages(names, texts);
  return isTrouble(pipeline) ? pipeline : { pipeline, workLimit };
}

/** Читает конвейер из Git клона. Рабочую папку клона не трогает. */
export function createPipelineSource({ startGit, hasRepository }: GitAccess) {
  const runs = createGitRuns(startGit);
  const findRepository = limitReading(hasRepository, gitLimitMs);

  /** Почему из клона нельзя читать. Если можно, возвращает `undefined`. */
  async function findRepositoryTrouble(clone: string): Promise<PipelineTrouble | undefined> {
    const isPresent = await findRepository(clone);
    if (isPresent === late) return { reason: PipelineTrouble.gitSilent };
    return isPresent ? undefined : { reason: PipelineTrouble.noRepository, path: clone };
  }

  /** Коммит ветки для новых задач. Другую ветку вместо основной называют настройки в основной. */
  async function followSettings(repository: GitRepository, mainCommit: string) {
    const files = await repository.readFiles(mainCommit, [configPath]);
    if (isTrouble(files)) return files;
    const named = readNewTaskBranch(files.get(configPath));
    if (named === undefined) return mainCommit;
    return isTrouble(named) ? named : repository.findCommit(named);
  }

  // Requirement: observation/pipeline-reading / Откуда берётся конвейер
  /** Коммит, на котором стоит ветка для новых задач. */
  async function findCommit(clone: string): Promise<string | PipelineTrouble> {
    const trouble = await findRepositoryTrouble(clone);
    if (trouble) return trouble;
    const repository = createGitRepository(runs, clone);
    const mainBranch = await repository.findMainBranch();
    if (isTrouble(mainBranch)) return mainBranch;
    const mainCommit = await repository.findCommit(mainBranch);
    return isTrouble(mainCommit) ? mainCommit : followSettings(repository, mainCommit);
  }

  /** Конвейер из этого коммита вместе с датой коммита. */
  async function read(clone: string, commit: string): Promise<ReadPipeline | PipelineTrouble> {
    const repository = createGitRepository(runs, clone);
    const written = await readWritten(repository, commit);
    if (isTrouble(written)) return written;
    const time = await repository.readTime(commit);
    return isTrouble(time) ? time : { ...written, commit, committedAt: time.toString() };
  }

  return { findCommit, read, whenStopped: runs.whenStopped, stopAll: runs.stopAll };
}
export type PipelineSource = ReturnType<typeof createPipelineSource>;
