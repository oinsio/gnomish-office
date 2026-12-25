import { readFile } from "node:fs/promises";
import type { UnknownStatus } from "../contract.ts";
import { FolderProblem, folderProblemOf } from "../folder-reading/folder-names.ts";
import { noSnapshot, unreadableSnapshot } from "./observed-factory.ts";

/** Содержимое файла снимка или причина, по которой его нет. */
export async function readSnapshotFile(path: string): Promise<string | UnknownStatus> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    // Других причин много: нет прав, на месте файла папка, диск сбоит. Снимка во всех случаях не прочитать.
    return folderProblemOf(error) === FolderProblem.notFound ? noSnapshot : unreadableSnapshot;
  }
}
