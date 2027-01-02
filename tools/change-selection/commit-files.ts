import { isSpecFile, type SpecFiles } from "../scenarios/spec-files.ts";
import { askProgram, listGitPaths } from "./run-program.ts";

/** Делит ответ Git на файлы. Перед каждым он пишет строку с размером в байтах, после него перенос. */
export function splitContents(answer: string, paths: string[]): [path: string, text: string][] {
  const bytes = Buffer.from(answer);
  let start = 0;
  return paths.map((path) => {
    const textStart = bytes.indexOf("\n", start) + 1;
    const size = Number(bytes.toString("utf8", start, textStart));
    if (Number.isNaN(size)) throw new Error(`Git не отдал ${path}`);
    start = textStart + size + 1;
    return [path, bytes.toString("utf8", textStart, textStart + size)];
  });
}

/** Спецификации, файлы задач и исключения в том виде, в каком их записал коммит. */
export function readSpecFilesAt(commit: string): SpecFiles {
  const filesOfCommit = ["-r", "--name-only", "--full-tree", commit, "openspec/"];
  const paths = listGitPaths("ls-tree", ...filesOfCommit).filter(isSpecFile);
  // Один вызов на все файлы, потому что вызов на каждый занял бы секунды.
  const answer = askProgram("git", ["cat-file", "--batch=%(objectsize)"], {
    input: paths.map((path) => `${commit}:${path}\n`).join(""),
  });
  return new Map(splitContents(answer, paths));
}
