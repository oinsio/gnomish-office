// @vitest-environment jsdom
import { cleanup, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { fold, inWindow, isUnfolded, openStage } from "../../../tests/fixtures/open-stage.tsx";
import { plainArbiter, plainCheck } from "../../../tests/fixtures/plain-stage.ts";
import {
  answerWith,
  block,
  file,
  filesOf,
  groups,
  isChosen,
  known,
  notes,
  openShared,
  type Reading,
  sharedOf,
  tab,
  tabNames,
  twoAgents,
  windowText,
} from "../../../tests/fixtures/shared-tab.tsx";
import type { LawText, SharedInstructions } from "../../observation/law-contract.ts";
import type { StageExecutor } from "../../workshop/pipeline.ts";
import type { OfficeRequests } from "../office-requests.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const firstCommit = "3bb10ebb00000000000000000000000000000000";

describe("Вкладки окна этапа", () => {
  // Scenario: ui/stage-window / При открытии выбрана вкладка этапа
  test("При открытии выбрана вкладка этапа, а общие инструкции приложение не просит", async () => {
    const readSharedInstructions = answerWith(twoAgents);
    await openStage({}, "ru", { requests: { readSharedInstructions } });
    expect(tabNames()).toEqual(["Этап", "Общие инструкции"]);
    expect(isChosen("Этап")).toBe(true);
    expect(isChosen("Общие инструкции")).toBe(false);
    expect(fold("Гном-работник")).toBeDefined();
    expect(readSharedInstructions).not.toHaveBeenCalled();
  });

  // Scenario: ui/stage-window / Переход на вкладку общих инструкций
  test("Переход на вкладку: разделов этапа нет, а заголовок и строка о законе на месте", async () => {
    const { readSharedInstructions } = await openShared(twoAgents);
    expect(isChosen("Общие инструкции")).toBe(true);
    expect(isChosen("Этап")).toBe(false);
    expect(inWindow().queryByRole("button", { name: "Гном-работник" })).toBeNull();
    expect(inWindow().getByRole("heading", { level: 2 }).textContent).toBe("1. specify");
    expect(windowText()).toContain("Закон для новых задач");
    expect(readSharedInstructions.mock.calls).toEqual([
      [{ factory: factory("bakery"), commit: firstCommit }],
    ]);
  });

  // Scenario: ui/stage-window / Вкладка выбирается стрелкой
  test("Содержимое вкладки названо её именем для программы чтения с экрана", async () => {
    await openShared(twoAgents);
    expect(inWindow().getByRole("tabpanel", { name: "Общие инструкции" })).toBeDefined();
  });
});

describe("Вкладка «Общие инструкции»", () => {
  // Scenario: ui/stage-window / Группы двух агентов
  test("Группы двух агентов: файлы стоят по порядку и свёрнуты", async () => {
    await openShared(twoAgents);
    expect(groups()).toEqual(["Агент claude", "Агент codex"]);
    expect(filesOf("Агент claude")).toEqual([".claude/rules/tdd.md", "CLAUDE.md"]);
    expect(filesOf("Агент codex")).toEqual(["AGENTS.md"]);
    expect(isUnfolded("CLAUDE.md")).toBe(false);
    expect(windowText()).not.toContain("Пиши по-русски");
  });

  // Scenario: ui/stage-window / Группы двух агентов
  test("В коммите есть только `AGENTS.md`: группа одна", async () => {
    await openShared(sharedOf({ codex: [file("AGENTS.md", "Запускай тесты")] }));
    expect(groups()).toEqual(["Агент codex"]);
  });

  // Scenario: ui/stage-window / Общих инструкций нет
  test("Общих инструкций нет: вкладка говорит об этом, а пометки о законе нет", async () => {
    await openShared(sharedOf({}));
    expect(windowText()).toContain("Общих инструкций в этом коммите нет");
    expect(windowText()).not.toContain("Эти файлы не входят в закон");
    expect(groups()).toEqual([]);
  });

  // Scenario: ui/stage-window / Git отвечает медленно на чтение общих инструкций
  test("Пока приложение не ответило, вкладка говорит, что общие инструкции читаются", async () => {
    const { promise, resolve } = Promise.withResolvers<SharedInstructions>();
    const readSharedInstructions = vi.fn<Reading>(() => promise);
    const { user } = await openStage({}, "ru", { requests: { readSharedInstructions } });
    await user.click(tab("Общие инструкции"));
    expect(windowText()).toContain("Общие инструкции читаются");
    resolve(twoAgents);
    expect(await inWindow().findByRole("region", { name: "Агент claude" })).toBeDefined();
    expect(windowText()).not.toContain("Общие инструкции читаются");
  });

  // Scenario: ui/stage-window / Общих инструкций нет
  test.each([
    [
      "Git отказал",
      { state: "unknown", trouble: { reason: "gitFailed", message: "fatal: bad object HEAD" } },
      ["Git не дал прочитать закон", "fatal: bad object HEAD"],
    ],
    [
      "клон не выбран",
      { state: "unknown", trouble: { reason: "cloneNotChosen" } },
      ["Git не дал прочитать закон", "Клон не выбран"],
    ],
    [
      "приложение не ответило",
      { outcome: "noAnswer" },
      ["Приложение не ответило. Попробуйте ещё раз."],
    ],
  ] as const)("Общие инструкции не прочитаны: %s", async (_case, answer, words) => {
    await openShared(answer);
    expect(notes()).toEqual(words);
    expect(groups()).toEqual([]);
  });
});

describe("Развёрнутая общая инструкция", () => {
  // Scenario: ui/stage-window / Правило развёрнуто
  test("Развёрнутый файл показан оформленным текстом", async () => {
    const { user } = await openShared(
      sharedOf({ claude: [file(".claude/rules/tdd.md", "# Порядок работы\n\nСначала тест")] }),
    );
    await user.click(fold(".claude/rules/tdd.md"));
    // Пока оформление загружается, блок не называет общую инструкцию законом.
    expect(block(".claude/rules/tdd.md").textContent).not.toContain("Закон читается");
    const heading = await within(block(".claude/rules/tdd.md")).findByRole("heading", {
      name: "Порядок работы",
    });
    expect(heading.tagName).toBe("H5");
    expect(block(".claude/rules/tdd.md").textContent).not.toContain("#");
  });

  // Scenario: ui/stage-window / Ссылка из общей инструкции
  test("Ссылка из общей инструкции открывает файл, а «Назад» возвращает вкладку с развёрнутым файлом", async () => {
    const readLawFile = vi.fn<OfficeRequests["readLawFile"]>(async () => ({
      isLaw: false,
      text: known("Слова проекта"),
    }));
    const readSharedInstructions = answerWith(
      sharedOf({
        claude: [file("CLAUDE.md", known("Слова в `docs/glossary.md`", ["docs/glossary.md"]))],
      }),
    );
    const { user } = await openStage({}, "ru", {
      requests: { readSharedInstructions, readLawFile },
    });
    await user.click(tab("Общие инструкции"));
    await user.click(fold("CLAUDE.md"));
    await user.click(await inWindow().findByRole("link", { name: "docs/glossary.md" }));
    expect(await inWindow().findByText("Слова проекта")).toBeDefined();
    expect(readLawFile).toHaveBeenCalledWith({
      factory: factory("bakery"),
      commit: firstCommit,
      path: "docs/glossary.md",
    });
    await user.click(fold("Назад"));
    expect(isChosen("Общие инструкции")).toBe(true);
    expect(isUnfolded("CLAUDE.md")).toBe(true);
  });

  // Scenario: ui/stage-window / Файл слишком велик
  test.each([
    ["tooLarge", "Файл CLAUDE.md больше 1 000 000 байт"],
    ["notText", "Файл CLAUDE.md не текст"],
  ] as const)("Файл не прочитан по причине %s: в блоке стоит причина", async (reason, words) => {
    const unread: LawText = { state: "unknown", trouble: { reason } };
    const { user } = await openShared(sharedOf({ claude: [file("CLAUDE.md", unread)] }));
    await user.click(fold("CLAUDE.md"));
    expect(block("CLAUDE.md").textContent).toContain(words);
  });
});

describe("Пометки на вкладке", () => {
  const conditional = sharedOf({
    claude: [
      file(".claude/rules/tdd.md", "Сначала упавший тест"),
      file(".claude/rules/test-cases.md", "Случаи", ["**/*.test.ts", "tests/**"]),
    ],
  });
  const agent = (name: string): StageExecutor => ({ kind: "agent", name, model: "pro" });

  // Scenario: ui/stage-window / Пометка о законе и условное правило
  test("Пометка о законе стоит над группами, а условное правило называет свои файлы", async () => {
    await openShared(conditional);
    expect(windowText()).toContain(
      "Эти файлы не входят в закон. Гном читает их из ветки своей задачи, и там они могут быть другими",
    );
    expect(block(".claude/rules/test-cases.md").textContent).toContain(
      "загружается при работе с файлами **/*.test.ts, tests/**",
    );
    expect(block(".claude/rules/tdd.md").textContent).not.toContain("загружается при работе");
  });

  // Scenario: ui/stage-window / Агент, которого приложение не знает
  test.each([
    ["у работника", { executor: agent("gemini") }],
    [
      "у судьи",
      {
        checks: [
          plainCheck({
            kind: "judgement",
            judgement: { executor: agent("gemini"), votes: null, criteriaPath: null },
          }),
        ],
      },
    ],
    ["у арбитра", { arbiter: plainArbiter({ executor: agent("gemini") }) }],
  ])(
    "Закон называет незнакомого агента %s: вкладка говорит, что его файлов не знает",
    async (_case, stage) => {
      await openShared(twoAgents, stage);
      expect(windowText()).toContain(
        "Какие файлы всегда получает агент gemini, приложение не знает",
      );
      expect(groups()).toEqual(["Агент claude", "Агент codex"]);
    },
  );

  // Scenario: ui/stage-window / Агент, которого приложение не знает
  test("Незнакомых агентов два: о каждом своя строка, по возрастанию имён", async () => {
    await openShared(sharedOf({}), {
      executor: agent("gemini"),
      arbiter: plainArbiter({ executor: agent("aider") }),
    });
    const lines = inWindow()
      .getAllByText(/приложение не знает$/)
      .map(({ textContent }) => textContent);
    expect(lines).toEqual([
      "Какие файлы всегда получает агент aider, приложение не знает",
      "Какие файлы всегда получает агент gemini, приложение не знает",
    ]);
  });

  // Scenario: ui/stage-window / Агент, которого приложение не знает
  test.each([
    ["закон не называет ни одного агента по имени", {}],
    ["закон называет знакомого агента", { executor: agent("claude") }],
  ])("Слов о незнакомом агенте нет: %s", async (_case, stage) => {
    await openShared(twoAgents, stage);
    expect(windowText()).not.toContain("приложение не знает");
    expect(groups()).toEqual(["Агент claude", "Агент codex"]);
  });
});
