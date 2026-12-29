import { screen, within } from "@testing-library/react";
import { vi } from "vitest";
import type { LawText, SharedInstructions } from "../../src/observation/law-contract.ts";
import type { OfficeRequests } from "../../src/ui/office-requests.ts";
import type { Stage } from "../../src/workshop/pipeline.ts";
import { inWindow, openStage } from "./open-stage.tsx";

export const known = (text: string, paths: string[] = []): LawText => ({
  state: "known",
  text,
  paths,
});
export const file = (path: string, text: LawText | string, loadedWith: string[] | null = null) => ({
  path,
  text: typeof text === "string" ? known(text) : text,
  loadedWith,
});
export type SharedFiles = ReturnType<typeof file>[];
/** Общие инструкции коммита: файлы каждого агента. */
export const sharedOf = (agents: Record<string, SharedFiles>): SharedInstructions => ({
  state: "known",
  knownAgents: ["claude", "codex"],
  agents: Object.entries(agents).map(([agent, files]) => ({ agent, files })),
});
export const twoAgents = sharedOf({
  claude: [
    file(".claude/rules/tdd.md", "Сначала упавший тест"),
    file("CLAUDE.md", "Пиши по-русски"),
  ],
  codex: [file("AGENTS.md", "Запускай тесты перед сдачей")],
});
export type Reading = OfficeRequests["readSharedInstructions"];
export const answerWith = (answer: Awaited<ReturnType<Reading>>) =>
  vi.fn<Reading>(async () => answer);

export const tab = (name: string) => inWindow().getByRole("tab", { name });
export const isChosen = (name: string) => tab(name).getAttribute("aria-selected") === "true";
export const tabNames = () =>
  inWindow()
    .getAllByRole("tab")
    .map(({ textContent }) => textContent);
export const groups = () =>
  inWindow()
    .queryAllByRole("region")
    .map((group) => group.getAttribute("aria-label"));
export const filesOf = (group: string) =>
  within(inWindow().getByRole("region", { name: group }))
    .getAllByRole("group")
    .map((block) => block.getAttribute("aria-label"));
export const block = (path: string) => inWindow().getByRole("group", { name: path });
/** Слова над списком файлов, по строке на каждую. */
export const notes = () =>
  Array.from(
    inWindow().getByRole("tabpanel").querySelectorAll(":scope > p"),
    (line) => line.textContent,
  );
export const windowText = () => screen.getByRole("dialog").textContent;

/** Открывает окно этапа `specify` и в нём вкладку «Общие инструкции». */
export async function openShared(
  answer: Awaited<ReturnType<Reading>>,
  stage: Partial<Stage> = {},
  language = "ru",
) {
  const readSharedInstructions = answerWith(answer);
  const page = await openStage(stage, language, { requests: { readSharedInstructions } });
  await page.user.click(tab(language === "ru" ? "Общие инструкции" : "Shared instructions"));
  return { ...page, readSharedInstructions };
}
