import { Temporal } from "../../shared/clock.ts";
import { PipelineTrouble } from "../pipeline-contract.ts";
import { describeGitFailure, type GitAnswer, type GitRuns } from "./git-run.ts";
import { isTrouble } from "./pipeline-knowledge.ts";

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
  files: () => ["cat-file", "--batch"],
};

/** Знаки, которых в названии ветки не бывает: Git понимает их как указание на другой коммит. */
const impossibleInBranch = /^-|\.\.|@\{|[\s~^:?*[\\]/;
const isPossibleBranch = (name: string) => !impossibleInBranch.test(name);

const commitId = /^[0-9a-f]{40,64}$/;
const seconds = /^\d+$/;
/** Заголовок файла в ответе `cat-file`: `5f3a… blob 120`. */
const fileHeader = /^[0-9a-f]+ (\w+) (\d+)$/;
/** Заголовок того, чего в коммите нет: `5f3a…:.gnomish/config.yaml missing`. */
const missingHeader = /^.+ missing$/;
const blob = "blob";

const msInSecond = 1000;

/** Ответ Git приходит по одному знаку на байт, а записан в UTF-8. */
const decode = (bytes: string) => Buffer.from(bytes, "latin1").toString("utf8");
const failure = ({ output, errors }: GitAnswer) => describeGitFailure(errors || decode(output));

/** Git ответил, что искомого нет. Если он при этом на что-то жалуется, это отказ. */
const hasFoundNothing = ({ code, errors }: GitAnswer) => code === nothingFound && !errors;

/**
 * Тексты файлов из ответа `cat-file`. Git отвечает о путях в том порядке, в котором его спросили.
 * Пути, по которому файла нет, нет и в итоге. Если ответ не разобрать, возвращает `undefined`.
 */
function parseFiles(output: string, paths: readonly string[]): Map<string, string> | undefined {
  const texts = new Map<string, string>();
  let position = 0;
  for (const path of paths) {
    const lineEnd = output.indexOf("\n", position);
    const header = output.slice(position, lineEnd);
    position = lineEnd + 1;
    if (missingHeader.test(header)) continue;
    const [, kind, size] = fileHeader.exec(header) ?? [];
    if (lineEnd < 0 || size === undefined) return undefined;
    const textEnd = position + Number(size);
    if (kind === blob) texts.set(path, decode(output.slice(position, textEnd)));
    position = textEnd + 1;
  }
  return texts;
}

/** То, что приложение узнаёт у Git о хранилище клона. */
export function createGitRepository({ run }: GitRuns, clone: string) {
  const ask = (words: readonly string[], input = "") => run({ clone, words, input });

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
    return answer.code === 0 && expected.test(line) ? line : failure(answer);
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
    return Temporal.Instant.fromEpochMilliseconds(Number(time) * msInSecond);
  }

  /** Тексты файлов коммита. Файла, которого в нём нет, нет и в ответе. */
  async function readFiles(
    commit: string,
    paths: readonly string[],
  ): Promise<Map<string, string> | PipelineTrouble> {
    const input = paths.map((path) => `${commit}:${path}\n`).join("");
    const answer = await ask(wordsFor.files(), input);
    if (isTrouble(answer)) return answer;
    if (answer.code !== 0) return failure(answer);
    return parseFiles(answer.output, paths) ?? failure(answer);
  }

  return { findMainBranch, findCommit, readTime, readFiles };
}
export type GitRepository = ReturnType<typeof createGitRepository>;
