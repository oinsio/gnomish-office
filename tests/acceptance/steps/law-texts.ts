import { existsSync } from "node:fs";
import { expect } from "@playwright/test";
import { knownText, nameReason, textWithoutCommit } from "../law-facts.ts";
import { type NamedStage, Then, When } from "../scenario-test.ts";

Then(
  "инструкция работника {settingsOwner} равна {value}",
  async ({ lawFacts }, named: NamedStage, text: string) =>
    expect(knownText(await lawFacts.instructions(named)).text).toBe(text),
);

Then("инструкция работника {settingsOwner} известна", async ({ lawFacts }, named: NamedStage) =>
  expect(knownText(await lawFacts.instructions(named)).text).not.toBe(""),
);

Then(
  "инструкция работника {settingsOwner} неизвестна по причине {text}",
  async ({ lawFacts }, named: NamedStage, reason: string) =>
    expect(nameReason(await lawFacts.instructions(named))).toBe(reason),
);

Then(
  "критерии оценки {value} {settingsOwner} равны {value}",
  async ({ lawFacts }, check: string, named: NamedStage, text: string) =>
    expect(knownText(await lawFacts.criteria(named, check)).text).toBe(text),
);

Then(
  "правила {settingsOwner} равны {value}",
  async ({ lawFacts }, named: NamedStage, text: string) =>
    expect(knownText(await lawFacts.rules(named)).text).toBe(text),
);

Then(
  "в инструкции работника {settingsOwner} текст {value} ведёт к файлу {value}",
  async ({ lawFacts }, named: NamedStage, written: string, path: string) => {
    const { text, paths } = knownText(await lawFacts.instructions(named));
    expect(text).toContain(`\`${written}\``);
    expect(paths).toContain(path);
  },
);

Then(
  "в инструкции работника {settingsOwner} текст {value} к файлу не ведёт",
  async ({ lawFacts }, named: NamedStage, written: string) => {
    const { text, paths } = knownText(await lawFacts.instructions(named));
    expect(text).toContain(`\`${written}\``);
    // Другой путь в этом тексте найден, значит, пути искали.
    expect(paths).toEqual([".claude/rules/tdd.md"]);
  },
);

/** Чтения содержимого файла из хранилища. Запуск, который узнаёт только размер, чтением не считается. */
const isReadingOf =
  (file: string) =>
  ({ words, input }: { words: string[]; input: string }) =>
    words.includes("--batch") && input.split("\n").some((name) => name.endsWith(`:${file}`));

Then(
  "приложение не читало из клона {value} файл {value}",
  async ({ computer, page, workshopPage }, clone: string, file: string) => {
    // К этому времени страница уже показала этапы: в цехе или в списке на странице настроек.
    await expect(workshopPage.shown.or(page.locator(".stages")).first()).toBeVisible();
    const runs = computer.git.runsIn(computer.real(clone));
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.filter(isReadingOf(file))).toEqual([]);
  },
);

Then(
  "приложение прочитало из клона {value} файл {value} один раз",
  async ({ computer }, clone: string, file: string) => {
    const reads = () => computer.git.runsIn(computer.real(clone)).filter(isReadingOf(file));
    await expect.poll(() => reads().length).toBe(1);
  },
);

When(
  "страница просит у приложения файл {value} закона фабрики {value}",
  async ({ application, pipelineFacts }, path: string, project: string) => {
    const { commit } = await pipelineFacts.known(project);
    const { last } = await application.readFound();
    const findFactory = () => last()?.factories.find((found) => found.project === project);
    await expect.poll(findFactory).toBeDefined();
    await application.ask("POST", "/api/law-file", { factory: findFactory(), commit, path });
  },
);

Then("приложение отвечает, что файла нет", ({ application }) => {
  const { status, body } = application.lastAnswer();
  expect(status).toBe(200);
  expect(JSON.parse(body).text).toEqual({ state: "unknown", trouble: { reason: "fileMissing" } });
});

Then("приложение не читало файл {value}", ({ application, computer }, path: string) => {
  expect(existsSync(computer.real(path))).toBe(true);
  expect(application.lastAnswer().body).not.toContain(textWithoutCommit);
});
