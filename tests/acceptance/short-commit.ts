import { expect, type Locator } from "@playwright/test";

/** В строке стоят ровно первые знаки коммита: следующего знака за ними уже нет. */
export async function expectShortCommit(line: Locator, commit: string, length: number) {
  await expect(line).toContainText(commit.slice(0, length));
  await expect(line).not.toContainText(commit.slice(0, length + 1));
}
