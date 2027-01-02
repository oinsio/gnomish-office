import { createHash, type Hash } from "node:crypto";
import { lstatSync, readFileSync, readlinkSync } from "node:fs";
import { askGit } from "../change-selection/run-program.ts";

/** Опись установленных библиотек. Её ведёт сам npm. */
const installedLibraries = "node_modules/.package-lock.json";

/**
 * Файлы, о которых Git знает, и новые, которые он предложил бы добавить. После коммита Git перечисляет
 * те же файлы в другом порядке, поэтому порядок здесь всегда свой.
 */
const listProjectFiles = () =>
  askGit("ls-files", "--cached", "--others", "--exclude-standard", "-z")
    .split("\0")
    .filter(Boolean)
    .sort();

/** Размер отделяет содержимое одного файла от пути следующего. Удалённого файла на диске нет, и его не учитываем. */
function addFile(hash: Hash, path: string) {
  const entry = lstatSync(path, { throwIfNoEntry: false });
  if (!entry) return;
  hash.update(`${path}\0${entry.mode}\0${entry.size}\0`);
  if (entry.isSymbolicLink()) hash.update(readlinkSync(path));
  if (entry.isFile()) hash.update(readFileSync(path));
}

/** Отпечаток всего, от чего зависит итог проверки. Он меняется, если изменился хотя бы один файл. */
export function readFingerprint(): string {
  const hash = createHash("sha256").update(process.version);
  for (const path of [installedLibraries, ...listProjectFiles()]) addFile(hash, path);
  return hash.digest("hex");
}
