// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import {
  fold,
  inWindow,
  isUnfolded,
  lawWith,
  openStage,
} from "../../../tests/fixtures/open-stage.tsx";
import {
  answerWith,
  block,
  file,
  groups,
  isChosen,
  openShared,
  type Reading,
  sharedOf,
  tab,
  tabNames,
  twoAgents,
  windowText,
} from "../../../tests/fixtures/shared-tab.tsx";
import type { SharedInstructions } from "../../observation/law-contract.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const firstCommit = "3bb10ebb00000000000000000000000000000000";
const nextCommit = "4cc20fcc00000000000000000000000000000000";

describe("Окно помнит вкладку", () => {
  // Scenario: ui/stage-window / Возврат на вкладку
  test("Возврат на вкладку: файл остался развёрнутым, а второй раз приложение не спрашивали", async () => {
    const { user, readSharedInstructions } = await openShared(twoAgents);
    await user.click(fold("CLAUDE.md"));
    await user.click(tab("Этап"));
    expect(fold("Гном-работник")).toBeDefined();
    await user.click(tab("Общие инструкции"));
    expect(isUnfolded("CLAUDE.md")).toBe(true);
    expect(await inWindow().findByText("Пиши по-русски")).toBeDefined();
    expect(readSharedInstructions).toHaveBeenCalledTimes(1);
  });

  // Scenario: ui/stage-window / Возврат на вкладку
  test("Человек ушёл со вкладки, пока приложение читало: ответ ждёт его возвращения", async () => {
    const { promise, resolve } = Promise.withResolvers<SharedInstructions>();
    const readSharedInstructions = vi.fn<Reading>(() => promise);
    const { user } = await openStage({}, "ru", { requests: { readSharedInstructions } });
    await user.click(tab("Общие инструкции"));
    await user.click(tab("Этап"));
    resolve(twoAgents);
    expect(fold("Гном-работник")).toBeDefined();
    expect(inWindow().queryByRole("region", { name: "Агент claude" })).toBeNull();
    await user.click(tab("Общие инструкции"));
    expect(groups()).toEqual(["Агент claude", "Агент codex"]);
    expect(readSharedInstructions).toHaveBeenCalledTimes(1);
  });

  // Scenario: ui/stage-window / Возврат на вкладку
  test.each([
    ["приложение не ответило", { outcome: "noAnswer" }],
    ["Git отказал", { state: "unknown", trouble: { reason: "gitSilent" } }],
  ] as const)(
    "Общие инструкции не прочитаны, потому что %s: после возврата на вкладку они читаются снова",
    async (_case, refusal) => {
      const { promise } = Promise.withResolvers<SharedInstructions>();
      const readSharedInstructions = vi.fn<Reading>(() => promise).mockResolvedValueOnce(refusal);
      const { user } = await openStage({}, "ru", { requests: { readSharedInstructions } });
      await user.click(tab("Общие инструкции"));
      await user.click(tab("Этап"));
      await user.click(tab("Общие инструкции"));
      expect(readSharedInstructions).toHaveBeenCalledTimes(2);
      expect(windowText()).toContain("Общие инструкции читаются");
    },
  );

  // Scenario: ui/stage-window / Возврат на вкладку
  test("Открыт файл по ссылке, человек выбирает другую вкладку: вместо файла показана она", async () => {
    const text = { state: "known" as const, text: "Слова в `docs/a.md`", paths: ["docs/a.md"] };
    const readLawFile = async () => ({
      isLaw: false,
      text: { ...text, text: "Слова проекта", paths: [] },
    });
    const readSharedInstructions = answerWith(sharedOf({ claude: [file("CLAUDE.md", text)] }));
    const { user } = await openStage({}, "ru", {
      requests: { readSharedInstructions, readLawFile },
    });
    await user.click(tab("Общие инструкции"));
    await user.click(fold("CLAUDE.md"));
    await user.click(await inWindow().findByRole("link", { name: "docs/a.md" }));
    expect(await inWindow().findByText("Слова проекта")).toBeDefined();
    await user.click(tab("Этап"));
    expect(fold("Гном-работник")).toBeDefined();
    expect(windowText()).not.toContain("Слова проекта");
  });

  // Scenario: ui/stage-window / Развернуть всё на вкладке
  test("«Развернуть всё» действует на выбранную вкладку и называется по её состоянию", async () => {
    const { user } = await openShared(twoAgents);
    await user.click(fold("Развернуть всё"));
    expect(await inWindow().findByText("Пиши по-русски")).toBeDefined();
    expect(await inWindow().findByText("Запускай тесты перед сдачей")).toBeDefined();
    expect(await inWindow().findByText("Сначала упавший тест")).toBeDefined();
    expect(fold("Свернуть всё")).toBeDefined();
    await user.click(tab("Этап"));
    expect(fold("Развернуть всё")).toBeDefined();
    expect(isUnfolded("Гном-работник")).toBe(false);
  });

  // Scenario: ui/stage-window / Развернуть всё на вкладке
  test("На вкладке этапа всё развёрнуто, а на общих инструкциях нет: кнопка зовёт развернуть", async () => {
    const { user } = await openStage({}, "ru", {
      requests: { readSharedInstructions: answerWith(twoAgents) },
    });
    await user.click(fold("Развернуть всё"));
    await user.click(tab("Общие инструкции"));
    expect(fold("Развернуть всё")).toBeDefined();
    expect(isUnfolded("CLAUDE.md")).toBe(false);
  });

  // Scenario: ui/stage-window / Новое открытие окна возвращает вкладку этапа
  test("Окно закрыли и открыли снова: выбрана вкладка этапа, и файлы свёрнуты", async () => {
    const { user } = await openShared(twoAgents);
    await user.click(fold("CLAUDE.md"));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "1. specify" }));
    expect(isChosen("Этап")).toBe(true);
    await user.click(tab("Общие инструкции"));
    expect(isUnfolded("CLAUDE.md")).toBe(false);
  });

  // Scenario: ui/stage-window / Возврат на вкладку
  test("Человек показал новый закон, и файла в нём больше нет: остальные развёрнутые остаются", async () => {
    const answers: Record<string, SharedInstructions> = {
      [firstCommit]: twoAgents,
      [nextCommit]: sharedOf({ claude: [file("CLAUDE.md", "Пиши по-русски и просто")] }),
    };
    const readSharedInstructions = vi.fn<Reading>(
      async ({ commit }) => answers[commit] ?? sharedOf({}),
    );
    const page = await openStage({}, "ru", { requests: { readSharedInstructions } });
    await page.user.click(tab("Общие инструкции"));
    await page.user.click(fold("CLAUDE.md"));
    await page.user.click(fold("AGENTS.md"));
    page.update({ pipelines: lawWith({}, nextCommit) });
    expect(await inWindow().findByText("Пиши по-русски")).toBeDefined();
    await page.user.click(fold("Показать новый закон"));
    expect(await inWindow().findByText("Пиши по-русски и просто")).toBeDefined();
    expect(groups()).toEqual(["Агент claude"]);
    expect(isChosen("Общие инструкции")).toBe(true);
    expect(readSharedInstructions).toHaveBeenLastCalledWith({
      factory: factory("bakery"),
      commit: nextCommit,
    });
  });
});

describe("Вкладки с клавиатуры и на языке интерфейса", () => {
  // Scenario: ui/stage-window / Вкладка выбирается стрелкой
  test.each([
    ["ArrowRight", "Этап", "Общие инструкции"],
    ["ArrowLeft", "Этап", "Общие инструкции"],
    ["ArrowLeft", "Общие инструкции", "Этап"],
    ["ArrowRight", "Общие инструкции", "Этап"],
  ])(
    "Клавиша %s на вкладке «%s» выбирает вкладку «%s» и ставит на неё выбор с клавиатуры",
    async (key, from, to) => {
      const { user } = await openStage({}, "ru", {
        requests: { readSharedInstructions: answerWith(twoAgents) },
      });
      await user.click(tab(from));
      await user.keyboard(`{${key}}`);
      expect(isChosen(to)).toBe(true);
      expect(isChosen(from)).toBe(false);
      expect(document.activeElement).toBe(tab(to));
    },
  );

  // Scenario: ui/stage-window / Вкладка выбирается стрелкой
  test("Клавиша Tab переходит со вкладки к её содержимому, минуя вторую вкладку", async () => {
    const { user } = await openShared(twoAgents);
    await user.keyboard("{Tab}");
    expect(document.activeElement).toBe(inWindow().getByRole("tabpanel"));
    expect(tab("Этап").tabIndex).toBe(-1);
    expect(tab("Общие инструкции").tabIndex).toBe(0);
  });

  // Scenario: ui/stage-window / Вкладка на английском
  test("Вкладка на английском: подписи переведены, а пути и тексты нет", async () => {
    const { user } = await openShared(
      sharedOf({
        claude: [
          file("CLAUDE.md", "Пиши по-русски"),
          file(".claude/rules/t.md", "Тесты", ["tests/**"]),
        ],
      }),
      { executor: { kind: "agent", name: "gemini", model: null } },
      "en",
    );
    expect(tabNames()).toEqual(["Stage", "Shared instructions"]);
    expect(groups()).toEqual(["Agent claude"]);
    expect(windowText()).toContain(
      "These files are not part of the law. The gnome reads them from its task branch, where they may differ",
    );
    expect(windowText()).toContain(
      "The app does not know which files the gemini agent always gets",
    );
    expect(block(".claude/rules/t.md").textContent).toContain(
      "loaded when working with files tests/**",
    );
    await user.click(fold("CLAUDE.md"));
    expect(await inWindow().findByText("Пиши по-русски")).toBeDefined();
  });
});
