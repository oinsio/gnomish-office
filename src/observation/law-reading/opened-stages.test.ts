import { expect, test, vi } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import type { LawText, OpenStage, StageLaws } from "../law-contract.ts";
import type { LawSource } from "./law-source.ts";
import { createOpenedStages } from "./opened-stages.ts";

const bakery = factory("bakery");
const weather = factory("weather");
const commit = "a".repeat(40);
const open = (stage: string, changed: Partial<OpenStage> = {}): OpenStage => ({
  factory: bakery,
  stage,
  commit,
  files: [`${stage}.md`],
  ...changed,
});
const text = (written: string): LawText => ({ state: "known", text: written, paths: [] });

/** Чтение, которое отвечает, когда попросит тест. */
function createStages() {
  const answers: (() => void)[] = [];
  const readTexts = vi.fn<LawSource["readTexts"]>((law, files) => {
    const { promise, resolve } = Promise.withResolvers<Map<string, LawText>>();
    answers.push(() => resolve(new Map(files.map((file) => [file, text(`${law.clone} ${file}`)]))));
    return promise;
  });
  const askFile = vi.fn<LawSource["readFile"]>(async (_law, path) => ({
    isLaw: true,
    text: text(path),
  }));
  const listFiles = vi.fn<LawSource["listFiles"]>(async () => []);
  const readFiles = vi.fn<LawSource["readFiles"]>(async () => new Map());
  const messages: StageLaws[] = [];
  const stages = createOpenedStages(
    { readTexts, readFile: askFile, listFiles, readFiles, stopAll: async () => {} },
    (laws) => messages.push(laws),
  );
  stages.followFactories([
    { factory: bakery, executable: { clone: "/code/bakery" } },
    { factory: weather, executable: { clone: null } },
  ]);
  async function answerAll() {
    for (const answer of answers.splice(0)) answer();
    await Promise.resolve();
    await Promise.resolve();
  }
  return {
    ...stages,
    readTexts,
    askFile,
    listFiles,
    answerAll,
    last: () => messages.at(-1),
    messages,
  };
}

test("Пока Git читает, об этапе ничего не сказано, а потом пришли тексты", async () => {
  const { followStages, answerAll, last } = createStages();
  followStages([open("implement")]);
  expect(last()).toEqual([]);
  await answerAll();
  expect(last()).toEqual([
    {
      factory: bakery,
      stage: "implement",
      commit,
      texts: [{ file: "implement.md", text: text("/code/bakery implement.md") }],
    },
  ]);
});

// Scenario: observation/law-reading / Окно закрыто
test("Окно закрыли, пока Git читал: ответ не уходит на страницу", async () => {
  const { followStages, answerAll, messages } = createStages();
  followStages([open("implement")]);
  followStages([]);
  const count = messages.length;
  await answerAll();
  expect(messages).toHaveLength(count);
});

// Scenario: observation/law-reading / Раздел развернули дважды
test("Прочитанный закон второй раз не читается, пока окно открыто", async () => {
  const { followStages, followFactories, answerAll, readTexts } = createStages();
  followStages([open("implement")]);
  followFactories([{ factory: bakery, executable: { clone: "/code/bakery" } }]);
  await answerAll();
  followStages([open("implement"), open("deliver")]);
  expect(readTexts.mock.calls.map(([, files]) => files)).toEqual([
    ["implement.md"],
    ["deliver.md"],
  ]);
});

// Scenario: observation/law-reading / Раздел развернули дважды
test("Окно закрыли и открыли снова: закон читается заново", async () => {
  const { followStages, answerAll, readTexts } = createStages();
  followStages([open("implement")]);
  await answerAll();
  followStages([]);
  followStages([open("implement")]);
  expect(readTexts).toHaveBeenCalledTimes(2);
});

test("Новый коммит того же этапа читается отдельно", async () => {
  const { followStages, answerAll, last } = createStages();
  followStages([open("implement")]);
  await answerAll();
  followStages([open("implement", { commit: "b".repeat(40) })]);
  expect(last()).toEqual([]);
});

test("Клон фабрики не выбран", async () => {
  const { followStages, readFile, askFile, last } = createStages();
  const unknown = { state: "unknown", trouble: { reason: "cloneNotChosen" } };
  followStages([open("implement", { factory: weather })]);
  expect(last()?.[0]?.texts).toEqual([{ file: "implement.md", text: unknown }]);
  const wish = { factory: weather, commit, path: "notes.md" };
  expect((await readFile(wish)).text).toEqual(unknown);
  expect(askFile).not.toHaveBeenCalled();
});

test("Файл по ссылке читается из клона фабрики", async () => {
  const { readFile, askFile } = createStages();
  await readFile({ factory: bakery, commit, path: "notes.md" });
  expect(askFile).toHaveBeenCalledWith({ clone: "/code/bakery", commit }, "notes.md");
});

// Scenario: observation/shared-instructions / Вкладка не открыта
test("Общие инструкции читаются из клона названной фабрики и только по просьбе", async () => {
  const { readShared, listFiles } = createStages();
  expect(listFiles).not.toHaveBeenCalled();
  const answer = await readShared({ factory: bakery, commit });
  expect(listFiles).toHaveBeenCalledWith({ clone: "/code/bakery", commit }, expect.any(Array));
  expect(answer).toEqual({ state: "known", knownAgents: ["claude", "codex"], agents: [] });
});

// Scenario: observation/shared-instructions / Git отказал при чтении общих инструкций
test.each([
  ["клон фабрики не выбран", weather],
  ["такой фабрики приложение не знает", factory("unknown")],
])("Общие инструкции неизвестны, и Git не запускается: %s", async (_case, asked) => {
  const { readShared, listFiles } = createStages();
  expect(await readShared({ factory: asked, commit })).toEqual({
    state: "unknown",
    trouble: { reason: "cloneNotChosen" },
  });
  expect(listFiles).not.toHaveBeenCalled();
});
