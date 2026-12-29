import { Knowledge } from "../contract.ts";
import { createGitRepository, type GitRepository } from "../git/git-repository.ts";
import { createGitRuns, type StartGit } from "../git/git-run.ts";
import { isTrouble } from "../git/git-trouble.ts";
import { createRepositoryCheck, type HasRepository } from "../git/repository-check.ts";
import type { GitTrouble } from "../git-contract.ts";
import { type LawFile, type LawText, LawTrouble } from "../law-contract.ts";
import { findMentions, isLawPath, isReadablePath, toProjectPath } from "./law-paths.ts";

type GitAccess = { startGit: StartGit; hasRepository: HasRepository };

/** Коммит закона и клон, в котором он лежит. */
export type LawCommit = { clone: string; commit: string };

/** Самый большой файл, который приложение покажет, в байтах. */
const longestText = 1_000_000;
/** Такой байт бывает в картинках и программах, а в тексте не бывает. */
const zeroByte = "\0";

const unknown = (trouble: LawTrouble): LawText => ({ state: Knowledge.unknown, trouble });

/** Причина, по которой файл читать нельзя. Размера нет, если такого файла нет в коммите. */
function findSizeTrouble(size: number | undefined): LawTrouble | undefined {
  if (size === undefined) return { reason: LawTrouble.fileMissing };
  return size > longestText ? { reason: LawTrouble.tooLarge } : undefined;
}

/** Пути, которые названы в каждом тексте и по которым в коммите лежит файл. */
async function findLinks(
  repository: GitRepository,
  commit: string,
  texts: ReadonlyMap<string, string>,
): Promise<Map<string, string[]> | GitTrouble> {
  const mentions = new Map(Array.from(texts, ([path, text]) => [path, findMentions(text)]));
  const all = [...new Set([...mentions.values()].flat())];
  const found = all.length > 0 ? await repository.readSizes(commit, all) : new Map();
  if (isTrouble(found)) return found;
  return new Map(
    Array.from(mentions, ([path, mentioned]) => [path, mentioned.filter((to) => found.has(to))]),
  );
}

/** Читает тексты закона и файлы по ссылкам из Git клона. Рабочую папку клона не трогает. */
export function createLawSource({ startGit, hasRepository }: GitAccess) {
  const runs = createGitRuns(startGit);
  const findRepositoryTrouble = createRepositoryCheck(hasRepository);

  /** Тексты файлов по путям от корня проекта. Отказ Git относится сразу ко всем. */
  async function readFiles(
    { clone, commit }: LawCommit,
    paths: readonly string[],
  ): Promise<Map<string, LawText> | GitTrouble> {
    const trouble = await findRepositoryTrouble(clone);
    if (trouble) return trouble;
    const repository = createGitRepository(runs, clone);
    const sizes = await repository.readSizes(commit, paths);
    if (isTrouble(sizes)) return sizes;
    const readable = paths.filter((path) => !findSizeTrouble(sizes.get(path)));
    // shortcut: все тексты этапа приходят одним ответом, переделать, когда вместе они станут больше 5 МБ
    const contents = await repository.readFiles(commit, readable);
    if (isTrouble(contents)) return contents;
    const texts = new Map([...contents].filter(([, content]) => !content.includes(zeroByte)));
    const links = await findLinks(repository, commit, texts);
    if (isTrouble(links)) return links;

    const describe = (path: string): LawText => {
      const text = texts.get(path);
      if (text === undefined) {
        return unknown(findSizeTrouble(sizes.get(path)) ?? { reason: LawTrouble.notText });
      }
      return { state: Knowledge.known, text, paths: links.get(path) ?? [] };
    };
    return new Map(paths.map((path) => [path, describe(path)]));
  }

  // Requirement: observation/law-reading / Какие тексты закона читаются
  // Requirement: observation/law-reading / Текст закона не прочитан
  /** Тексты файлов, которые назвал файл этапа. Их пути считаются от папки закона. */
  async function readTexts(
    law: LawCommit,
    files: readonly string[],
  ): Promise<Map<string, LawText>> {
    const paths = new Map(files.map((file) => [file, toProjectPath(file)]));
    const insideLaw = [...paths.values()].filter((path) => path !== undefined);
    const askable = [...new Set(insideLaw)].filter(isReadablePath);
    const texts = askable.length > 0 ? await readFiles(law, askable) : new Map<string, LawText>();

    const describe = (path: string | undefined): LawText => {
      if (path === undefined) return unknown({ reason: LawTrouble.outsideLaw });
      if (!isReadablePath(path)) return unknown({ reason: LawTrouble.fileMissing });
      if (isTrouble(texts)) return unknown(texts);
      return texts.get(path) ?? unknown({ reason: LawTrouble.fileMissing });
    };
    return new Map(Array.from(paths, ([file, path]) => [file, describe(path)]));
  }

  // Requirement: observation/law-reading / Файл по ссылке
  /** Файл по пути от корня проекта. Путь пришёл снаружи, поэтому сначала проверяется он сам. */
  async function readFile(law: LawCommit, path: string): Promise<LawFile> {
    const isLaw = isLawPath(path);
    const missing = unknown({ reason: LawTrouble.fileMissing });
    if (!isReadablePath(path)) return { isLaw, text: missing };
    const texts = await readFiles(law, [path]);
    return { isLaw, text: isTrouble(texts) ? unknown(texts) : (texts.get(path) ?? missing) };
  }

  /** Пути файлов коммита в названных местах проекта. */
  async function listFiles(
    { clone, commit }: LawCommit,
    places: readonly string[],
  ): Promise<string[] | GitTrouble> {
    const trouble = await findRepositoryTrouble(clone);
    return trouble ?? createGitRepository(runs, clone).listFiles(commit, places);
  }

  return { readTexts, readFile, readFiles, listFiles, stopAll: runs.stopAll };
}
export type LawSource = ReturnType<typeof createLawSource>;
