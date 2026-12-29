import type { Temporal } from "../../shared/clock.ts";
import type { GitTrouble } from "../git-contract.ts";
import { PipelineTrouble } from "../pipeline-contract.ts";
import {
  createObjectReading,
  createSizeReading,
  describeRefusal,
  secondsToMoment,
} from "./git-objects.ts";
import type { GitAnswer, GitRuns } from "./git-run.ts";
import { isTrouble } from "./git-trouble.ts";

const branchFolder = "refs/remotes/origin/";
/** Так Git отвечает, что искомого нет. Остальные коды значат ошибку. */
const nothingFound = 1;

const branchRef = (branch: string) => `${branchFolder}${branch}`;

// Requirement: observation/pipeline-reading / Клон остаётся нетронутым
/** Все команды, с которыми приложение запускает Git. Они только читают хранилище на диске. */
const wordsFor = {
  mainBranch: () => ["symbolic-ref", "--quiet", branchRef("HEAD")],
  commit: (branch: string) => ["rev-parse", "--verify", "--quiet", `${branchRef(branch)}^{commit}`],
  /** Время коммита в секундах. Подпись не проверяем, потому что для этого Git запустил бы другую программу. */
  time: (commit: string) => ["log", "-1", "--no-show-signature", "--format=%ct", commit],
  objects: () => ["cat-file", "--batch"],
  /** О каждом объекте только заголовок, без содержимого. */
  headers: () => ["cat-file", "--batch-check"],
  /** Коммиты, которые меняли файл, от первого к последнему. */
  changesOf: (commit: string, path: string) => [
    "log",
    "--reverse",
    "--no-show-signature",
    "--format=%H",
    commit,
    "--",
    path,
  ],
};

/** Знаки, которых в названии ветки не бывает: Git понимает их как указание на другой коммит. */
const impossibleInBranch = /^-|\.\.|@\{|[\s~^:?*[\\]/;
const isPossibleBranch = (name: string) => !impossibleInBranch.test(name);

const commitId = /^[0-9a-f]{40,64}$/;
const seconds = /^\d+$/;

/** Git ответил, что искомого нет. Если он при этом на что-то жалуется, это отказ. */
const hasFoundNothing = ({ code, errors }: GitAnswer) => code === nothingFound && !errors;

/** То, что приложение узнаёт у Git о хранилище клона. О запусках потом спрашивает `reader`. */
export function createGitRepository({ run }: GitRuns, clone: string, reader = clone) {
  const ask = (words: readonly string[], input = "") => run({ clone, words, input }, reader);

  /** Ответ из нескольких строк. */
  async function askLines(words: readonly string[]): Promise<string[] | GitTrouble> {
    const answer = await ask(words);
    if (isTrouble(answer)) return answer;
    return answer.code === 0 ? answer.output.split("\n").filter(Boolean) : describeRefusal(answer);
  }

  /** Ответ одной строкой. Если Git ничего не нашёл, вместо неё стоит причина `absent`. */
  async function askLine(
    words: readonly string[],
    expected: RegExp,
    absent?: PipelineTrouble,
  ): Promise<string | PipelineTrouble> {
    const answer = await ask(words);
    if (isTrouble(answer)) return answer;
    if (absent && hasFoundNothing(answer)) return absent;
    const line = answer.output.trim();
    return answer.code === 0 && expected.test(line) ? line : describeRefusal(answer);
  }

  /** Название основной ветки проекта, как её знает клон. */
  async function findMainBranch(): Promise<string | PipelineTrouble> {
    const ref = await askLine(wordsFor.mainBranch(), new RegExp(`^${branchFolder}\\S+$`), {
      reason: PipelineTrouble.mainBranchUnknown,
    });
    return isTrouble(ref) ? ref : ref.slice(branchFolder.length);
  }

  async function findCommit(branch: string): Promise<string | PipelineTrouble> {
    const missing: PipelineTrouble = { reason: PipelineTrouble.branchMissing, branch };
    if (!isPossibleBranch(branch)) return missing;
    return askLine(wordsFor.commit(branch), commitId, missing);
  }

  async function readTime(commit: string): Promise<Temporal.Instant | PipelineTrouble> {
    const time = await askLine(wordsFor.time(commit), seconds);
    if (isTrouble(time)) return time;
    return secondsToMoment(time);
  }

  /** Коммиты, которые меняли или убирали файл, от первого к последнему. */
  const findChanges = (commit: string, path: string): Promise<string[] | GitTrouble> =>
    askLines(wordsFor.changesOf(commit, path));

  return {
    findMainBranch,
    findCommit,
    readTime,
    findChanges,
    ...createObjectReading((input) => ask(wordsFor.objects(), input)),
    ...createSizeReading((input) => ask(wordsFor.headers(), input)),
  };
}
export type GitRepository = ReturnType<typeof createGitRepository>;
