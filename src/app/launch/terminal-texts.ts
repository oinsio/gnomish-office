import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { type InterfaceTexts, prepareTexts } from "../../ui/interface-texts.ts";

// Requirement: app/launch / Язык сообщений в терминале
/** Тексты для терминала на языке системы. */
export async function readTerminalTexts(
  localesFolder: string,
  systemLanguage: string,
): Promise<InterfaceTexts> {
  const files: Record<string, unknown> = {};
  for (const name of await readdir(localesFolder)) {
    files[name] = JSON.parse(await readFile(join(localesFolder, name), "utf8"));
  }
  return prepareTexts(files, { preferred: [systemLanguage] }).i18n;
}
