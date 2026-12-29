import { Temporal } from "../../shared/clock.ts";
import type { GitTrouble } from "../git-contract.ts";
import { describeGitFailure, type GitAnswer } from "./git-run.ts";
import { isTrouble } from "./git-trouble.ts";

/** Как Git называет файл коммита. */
export const fileIn = (commit: string, path: string) => `${commit}:${path}`;

/** Заголовок объекта в ответе `cat-file`: `5f3a… blob 120`. */
const objectHeader = /^([0-9a-f]+) (\w+) (\d+)$/;
/** Заголовок того, чего в хранилище нет: `5f3a…:.gnomish/config.yaml missing`. */
const missingHeader = /^.+ missing$/;
/** Виды объектов в хранилище: файл и коммит. */
const ObjectKind = { blob: "blob", commit: "commit" } as const;
/** Кто и когда записал коммит: `committer Анна <anna@example.com> 1766641038 +0300`. */
const committerLine = /^committer .* (\d+) [+-]\d+$/m;

const msInSecond = 1000;

/** Ответ Git приходит по одному знаку на байт, а записан в UTF-8. */
const decode = (bytes: string) => Buffer.from(bytes, "latin1").toString("utf8");
export const describeRefusal = ({ output, errors }: GitAnswer) =>
  describeGitFailure(errors || decode(output));

export const secondsToMoment = (text: string) =>
  Temporal.Instant.fromEpochMilliseconds(Number(text) * msInSecond);

type GitObject = { id: string; kind: string; text: string };

/**
 * Объекты из ответа `cat-file`. Git отвечает об именах в том порядке, в котором его спросили.
 * Имени, по которому ничего нет, нет и в итоге. Если ответ не разобрать, возвращает `undefined`.
 */
function parseObjects(
  output: string,
  names: readonly string[],
): Map<string, GitObject> | undefined {
  const objects = new Map<string, GitObject>();
  let position = 0;
  for (const name of names) {
    const lineEnd = output.indexOf("\n", position);
    const header = output.slice(position, lineEnd);
    position = lineEnd + 1;
    if (missingHeader.test(header)) continue;
    const [, id, kind, size] = objectHeader.exec(header) ?? [];
    if (lineEnd < 0 || !id || !kind || !size) return undefined;
    const textEnd = position + Number(size);
    objects.set(name, { id, kind, text: decode(output.slice(position, textEnd)) });
    position = textEnd + 1;
  }
  return objects;
}

/** Последний коммит ветки и когда он сделан. */
export type BranchTip = { commit: string; committedAt: Temporal.Instant };

function describeTip({ id, kind, text }: GitObject): BranchTip | undefined {
  const time = committerLine.exec(text)?.[1];
  if (kind !== ObjectKind.commit || !time) return undefined;
  return { commit: id, committedAt: secondsToMoment(time) };
}

/** Узнаёт размеры файлов, не читая их. Имена функция `ask` передаёт на вход Git, по одному в строке. */
export function createSizeReading(ask: (input: string) => Promise<GitAnswer | GitTrouble>) {
  /** Размеры файлов коммита в байтах. Папки и того, чего в коммите нет, нет и в ответе. */
  async function readSizes(
    commit: string,
    paths: readonly string[],
  ): Promise<Map<string, number> | GitTrouble> {
    const answer = await ask(paths.map((path) => `${fileIn(commit, path)}\n`).join(""));
    if (isTrouble(answer)) return answer;
    const headers = answer.output.split("\n").slice(0, -1);
    if (answer.code !== 0 || headers.length !== paths.length) return describeRefusal(answer);
    return new Map(
      paths.flatMap((path, place) => {
        const [, , kind, size] = objectHeader.exec(headers[place] ?? "") ?? [];
        return kind === ObjectKind.blob ? [[path, Number(size)] as const] : [];
      }),
    );
  }

  /** Номера объектов по именам. Имени, по которому в хранилище ничего нет, нет и в ответе. */
  async function findIds(names: readonly string[]): Promise<Map<string, string> | GitTrouble> {
    const answer = await ask(names.map((name) => `${name}\n`).join(""));
    if (isTrouble(answer)) return answer;
    const headers = answer.output.split("\n").slice(0, -1);
    if (answer.code !== 0 || headers.length !== names.length) return describeRefusal(answer);
    return new Map(
      names.flatMap((name, place) => {
        const [, id] = objectHeader.exec(headers[place] ?? "") ?? [];
        return id ? [[name, id] as const] : [];
      }),
    );
  }

  return { readSizes, findIds };
}

/** Знак, которым Git разделяет пути в ответе с ключом `-z`. */
const pathEnd = "\0";

/** Узнаёт, какие файлы лежат в коммите. Места поиска функция `ask` передаёт Git словами. */
export function createFileListing(
  ask: (commit: string, places: readonly string[]) => Promise<GitAnswer | GitTrouble>,
) {
  /** Пути файлов коммита, которые названы сами или лежат в названных папках на любой глубине. */
  async function listFiles(
    commit: string,
    places: readonly string[],
  ): Promise<string[] | GitTrouble> {
    const answer = await ask(commit, places);
    if (isTrouble(answer)) return answer;
    if (answer.code !== 0) return describeRefusal(answer);
    return decode(answer.output).split(pathEnd).filter(Boolean);
  }

  return { listFiles };
}

/** Читает объекты хранилища. Их имена функция `ask` передаёт на вход Git, по одному в строке. */
export function createObjectReading(ask: (input: string) => Promise<GitAnswer | GitTrouble>) {
  /** Объекты хранилища по именам. Имени, по которому ничего нет, нет и в ответе. */
  async function readObjects(
    names: readonly string[],
  ): Promise<Map<string, GitObject> | GitTrouble> {
    const answer = await ask(names.map((name) => `${name}\n`).join(""));
    if (isTrouble(answer)) return answer;
    if (answer.code !== 0) return describeRefusal(answer);
    return parseObjects(answer.output, names) ?? describeRefusal(answer);
  }

  /** Последние коммиты веток, которые в хранилище есть. Ветки названы полностью: `refs/heads/main`. */
  async function findTips(refs: readonly string[]): Promise<Map<string, BranchTip> | GitTrouble> {
    const objects = await readObjects(refs);
    if (isTrouble(objects)) return objects;
    return new Map(
      [...objects].flatMap(([ref, object]) => {
        const tip = describeTip(object);
        return tip ? [[ref, tip] as const] : [];
      }),
    );
  }

  /** Тексты файлов разных коммитов. Файл назван вместе с коммитом, как в `fileIn`. */
  async function readAll(names: readonly string[]): Promise<Map<string, string> | GitTrouble> {
    const objects = await readObjects(names);
    if (isTrouble(objects)) return objects;
    const files = [...objects].filter(([, { kind }]) => kind === ObjectKind.blob);
    return new Map(files.map(([name, { text }]) => [name, text]));
  }

  /** Тексты файлов одного коммита. Файла, которого в нём нет, нет и в ответе. */
  async function readFiles(
    commit: string,
    paths: readonly string[],
  ): Promise<Map<string, string> | GitTrouble> {
    const texts = await readAll(paths.map((path) => fileIn(commit, path)));
    if (isTrouble(texts)) return texts;
    return new Map(
      paths.flatMap((path) => {
        const text = texts.get(fileIn(commit, path));
        return text === undefined ? [] : [[path, text]];
      }),
    );
  }

  return { findTips, readAll, readFiles };
}
