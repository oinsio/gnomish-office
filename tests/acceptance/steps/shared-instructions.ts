import { expect } from "@playwright/test";
import { type NamedStage, Then } from "../scenario-test.ts";
import { nameFileTrouble } from "../shared-instructions-facts.ts";

/** Фраза называет агента или файл и фабрику так же, как этап и фабрику. */
type NamedOfFactory = NamedStage;

// Сейчас открыта вкладка одной фабрики, поэтому ответ приложения относится к ней.

Then(
  "общие инструкции агента {factoryStage} состоят из файлов {values}",
  async ({ sharedFacts }, { stage: agent }: NamedOfFactory, paths: string[]) =>
    expect(await sharedFacts.pathsOf(agent)).toEqual(paths),
);

Then("общих инструкций у фабрики {value} нет", async ({ sharedFacts }, _factory: string) =>
  expect(await sharedFacts.agents()).toEqual([]),
);

Then(
  "правило {factoryStage} загружается при работе с файлами {values}",
  async ({ sharedFacts }, { stage: path }: NamedOfFactory, files: string[]) =>
    expect((await sharedFacts.file(path)).loadedWith).toEqual(files),
);

Then(
  "правило {factoryStage} загружается всегда",
  async ({ sharedFacts }, { stage: path }: NamedOfFactory) =>
    expect((await sharedFacts.file(path)).loadedWith).toBeNull(),
);

Then(
  "текст общей инструкции {factoryStage} равен {value}",
  async ({ sharedFacts }, { stage: path }: NamedOfFactory, text: string) =>
    expect((await sharedFacts.file(path)).text).toMatchObject({ state: "known", text }),
);

Then(
  "текст общей инструкции {factoryStage} неизвестен по причине {text}",
  async ({ sharedFacts }, { stage: path }: NamedOfFactory, reason: string) =>
    expect(nameFileTrouble(await sharedFacts.file(path))).toBe(reason),
);

Then(
  "общие инструкции фабрики {value} неизвестны по причине {text}",
  async ({ sharedFacts }, _factory: string, reason: string) =>
    expect(await sharedFacts.trouble()).toBe(reason),
);
