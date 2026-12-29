import { createGitClone, type GitClone, type WrittenMove } from "../fixtures/git-clone.ts";
import {
  pipelineFiles,
  simplePipeline,
  type WrittenPipeline,
  type WrittenStage,
} from "../fixtures/pipeline-files.ts";
import type { FactoryFiles } from "./factory-files.ts";
import type { HumanComputer } from "./human-computer.ts";

const mainBranch = "main";

/** Конвейер одной ветки, файлы, которые сценарий испортил, и остальные файлы по путям от корня. */
type Branch = {
  pipeline: WrittenPipeline;
  damaged: Map<string, string>;
  others: Map<string, string>;
};

type KnownClone = { git: GitClone; branches: Map<string, Branch> };

/** Хранилища Git, которые появляются, когда сценарий впервые называет клон. */
function createClones(computer: HumanComputer) {
  const clones = new Map<string, KnownClone>();
  return (clone: string): KnownClone => {
    const opened = clones.get(clone);
    if (opened) return opened;
    const git = createGitClone(computer.real(clone), mainBranch);
    git.knowMainBranch();
    const known = { git, branches: new Map<string, Branch>() };
    clones.set(clone, known);
    return known;
  };
}

function keepDescribed(pipeline: WrittenPipeline, earlier?: WrittenPipeline): WrittenPipeline {
  for (const [name, described] of earlier?.stages ?? []) {
    if (pipeline.stages.has(name)) pipeline.stages.set(name, described);
  }
  return pipeline;
}

/** Всё, что лежит в коммите ветки. Пути считаются от корня проекта. */
function allFiles({ pipeline, damaged, others }: Branch): Map<string, string> {
  const files = new Map([...pipelineFiles(pipeline), ...damaged]);
  const factoryFiles = Array.from(files, ([path, text]) => [`.gnomish/${path}`, text] as const);
  return new Map([...factoryFiles, ...others]);
}

export type PipelineBranch = Branch;

/** Что нужно знать о клонах, чтобы записывать коммиты закона и историю ветки. */
type Clones = {
  open: (clone: string) => KnownClone;
  cloneOf: (project: string) => string;
  setStages: (clone: string, names: readonly string[]) => void;
};
export type LawCommits = ReturnType<typeof createLawCommits>;

/** Коммиты закона в стороне от основной ветки и история того, как ветка по ним шла. */
export function createLawCommits(computer: HumanComputer, { open, cloneOf, setStages }: Clones) {
  /**
   * Коммит в стороне от веток. В нём то же, что в основной ветке, кроме того, что поменял `change`.
   * Основная ветка остаётся на своём коммите.
   */
  function commitAside(project: string, name: string, change: (branch: Branch) => void) {
    const clone = cloneOf(project);
    if (!open(clone).branches.has(mainBranch)) setStages(clone, ["implement"]);
    const branch = structuredClone(open(clone).branches.get(mainBranch));
    if (!branch) throw new Error(`В клоне ${clone} нет основной ветки`);
    change(branch);
    const { git } = open(clone);
    const ref = `refs/aside/${name}`;
    git.addCommit(ref, allFiles(branch));
    computer.remember(clone);
    return git.lastCommitOf(ref) ?? "";
  }

  /** Коммит, на котором сейчас стоит основная ветка клона проекта. */
  function currentCommit(project: string) {
    const clone = cloneOf(project);
    if (!open(clone).branches.has(mainBranch)) setStages(clone, ["implement"]);
    return open(clone).git.commitOf(mainBranch);
  }

  /** Заменяет историю основной ветки: когда копия ветки с сервера переходила на какой коммит. */
  function writeHistory(project: string, moves: readonly WrittenMove[]) {
    const clone = cloneOf(project);
    open(clone).git.writeHistory(mainBranch, moves);
    computer.remember(clone);
  }

  return { commitAside, currentCommit, writeHistory };
}

/** Хранилища Git в клонах проектов и конвейеры в их ветках. */
export function createProjectPipelines(computer: HumanComputer, factoryFiles: FactoryFiles) {
  const open = createClones(computer);

  function commit(clone: string, name: string) {
    const { git, branches } = open(clone);
    const branch = branches.get(name);
    if (!branch) throw new Error(`Сценарий не описал ветку ${name} клона ${clone}`);
    git.commitTo(name, allFiles(branch));
    computer.remember(clone);
  }

  /**
   * Заменяет конвейер ветки другим. У нового этапа обычный исполнитель и нет проверок, а этап,
   * который сценарий уже описал, остаётся прежним.
   */
  function setStages(clone: string, names: readonly string[], branch = mainBranch) {
    const { branches } = open(clone);
    const pipeline = keepDescribed(simplePipeline(names), branches.get(branch)?.pipeline);
    const others = branches.get(branch)?.others ?? new Map<string, string>();
    branches.set(branch, { pipeline, damaged: new Map(), others });
    commit(clone, branch);
  }

  /** Клон, из которого сценарий читает конвейер проекта. */
  function cloneOf(project: string): string {
    if (factoryFiles.project(project).clones.length === 0) factoryFiles.registerUsualClone(project);
    const [clone = ""] = factoryFiles.project(project).clones;
    return clone;
  }

  /** Меняет конвейер в основной ветке. Если сценарий его ещё не описал, в нём один этап `implement`. */
  function changeIn(clone: string, change: (branch: Branch) => void) {
    if (!open(clone).branches.has(mainBranch)) setStages(clone, ["implement"]);
    const branch = open(clone).branches.get(mainBranch);
    if (!branch) throw new Error(`В клоне ${clone} нет основной ветки`);
    change(branch);
    commit(clone, mainBranch);
  }

  const change = (project: string, act: (branch: Branch) => void) =>
    changeIn(cloneOf(project), act);

  /** Заменяет только этапы. Остальные настройки ветки, например предел задач, прежние. */
  const replaceStages = (project: string, names: readonly string[]) =>
    change(project, ({ pipeline }) => {
      const { order, stages } = simplePipeline(names);
      Object.assign(pipeline, { order, stages });
    });

  function changeStage(
    project: string,
    name: string,
    act: (stage: WrittenStage, branch: Branch) => void,
  ) {
    change(project, (branch) => {
      const stage = branch.pipeline.stages.get(name);
      if (!stage) throw new Error(`В конвейере проекта ${project} нет этапа ${name}`);
      act(stage, branch);
    });
  }

  /** В основной ветке нет ни одного файла фабрики. */
  function leaveWithoutPipeline(clone: string) {
    open(clone).git.commitTo(mainBranch, new Map([["README.md", "Пекарня\n"]]));
    computer.remember(clone);
  }

  return {
    open,
    cloneOf,
    setStages,
    change,
    changeIn,
    changeStage,
    replaceStages,
    leaveWithoutPipeline,
  };
}

export type ProjectPipelines = ReturnType<typeof createProjectPipelines>;
