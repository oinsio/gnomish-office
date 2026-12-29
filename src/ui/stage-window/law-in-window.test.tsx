// @vitest-environment jsdom
import { act, cleanup, screen, within } from "@testing-library/react";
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
import { plainArbiter, plainCheck } from "../../../tests/fixtures/plain-stage.ts";
import { knownPipeline, pipelinesOf } from "../../../tests/fixtures/show-office.tsx";
import type { LawFile, LawText, LawTrouble } from "../../observation/law-contract.ts";
import type { Stage } from "../../workshop/pipeline.ts";
import type { OfficeRequests } from "../office-requests.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const firstCommit = "3bb10ebb00000000000000000000000000000000";
const nextCommit = "4cc20fcc00000000000000000000000000000000";
const instructed = { instructionsPath: "work.md" };
const known = (text: string, paths: string[] = []): LawText => ({ state: "known", text, paths });
const unknown = (trouble: LawTrouble): LawText => ({ state: "unknown", trouble });
const lawOf = (texts: Record<string, LawText>, commit = firstCommit) => [
  {
    factory: factory("bakery"),
    stage: "specify",
    commit,
    texts: Object.entries(texts).map(([file, text]) => ({ file, text })),
  },
];

const block = (name: string) => inWindow().getByRole("group", { name });
const headings = (level: number) =>
  inWindow()
    .queryAllByRole("heading", { level })
    .map(({ textContent }) => textContent);

/** Открывает окно этапа с инструкцией `work.md` и разворачивает её. */
async function openInstructions(
  text: LawText | undefined,
  requests: Partial<OfficeRequests> = {},
  stage: Partial<Stage> = instructed,
) {
  const laws = text && lawOf({ "work.md": text });
  const page = await openStage(stage, "ru", { requests, laws });
  await page.user.click(fold("Гном-работник"));
  await page.user.click(fold("Инструкция"));
  return page;
}

describe("Тексты закона", () => {
  test("Приложение узнаёт об открытом окне и о каждом файле один раз", async () => {
    const showStage = vi.fn();
    const judge = (criteriaPath: string | null) =>
      plainCheck({ judgement: { executor: null, votes: null, criteriaPath } });
    const { user } = await openStage(
      {
        ...instructed,
        checks: [judge("style.md"), judge("style.md"), judge(null)],
        arbiter: plainArbiter({ rulesPath: "rules.md" }),
      },
      "ru",
      { requests: { showStage } },
    );
    expect(showStage).toHaveBeenLastCalledWith({
      factory: factory("bakery"),
      stage: "specify",
      commit: firstCommit,
      files: ["work.md", "style.md", "rules.md"],
    });
    await user.keyboard("{Escape}");
    expect(showStage).toHaveBeenLastCalledWith(undefined);
  });

  test("Файл этапа не называет текстов: просить нечего", async () => {
    const showStage = vi.fn();
    await openStage({}, "ru", { requests: { showStage } });
    expect(showStage).not.toHaveBeenCalled();
  });

  // Scenario: ui/stage-window / Инструкция работника оформлена
  test("Инструкция оформлена, и её заголовок ниже заголовка блока", async () => {
    await openInstructions(known("# Порядок\n\nПиши **тесты**"));
    expect(await within(block("Инструкция")).findByText("тесты")).toBeDefined();
    expect(headings(4)).toEqual(["Инструкция"]);
    expect(headings(5)).toEqual(["Порядок"]);
  });

  // Scenario: ui/stage-window / Git отвечает медленно на чтение закона
  test("Текст ещё читается, а потом приходит", async () => {
    const page = await openInstructions(undefined);
    expect(block("Инструкция").textContent).toContain("Закон читается");
    page.update({ laws: lawOf({ "work.md": known("Готово") }) });
    expect(await within(block("Инструкция")).findByText("Готово")).toBeDefined();
    expect(block("Инструкция").textContent).not.toContain("Закон читается");
  });

  // Scenario: ui/stage-window / Инструкция работника оформлена
  test("У инструкции и правил арбитра разные файлы: каждый текст стоит на своём месте", async () => {
    const stage = { ...instructed, arbiter: plainArbiter({ rulesPath: "rules.md" }) };
    const { user } = await openStage(stage, "ru", {
      laws: lawOf({ "work.md": known("Пиши код"), "rules.md": known("Решай сам") }),
    });
    await user.click(fold("Развернуть всё"));
    expect(await within(block("Инструкция")).findByText("Пиши код")).toBeDefined();
    expect(await within(block("Правила арбитра")).findByText("Решай сам")).toBeDefined();
  });

  test("Тексты другого коммита не показаны", async () => {
    const page = await openInstructions(undefined);
    page.update({ laws: lawOf({ "work.md": known("Чужое") }, nextCommit) });
    expect(block("Инструкция").textContent).toContain("Закон читается");
  });

  test("Тексты другого этапа не показаны", async () => {
    const page = await openInstructions(undefined);
    const laws = lawOf({ "work.md": known("Чужое") });
    page.update({ laws: laws.map((law) => ({ ...law, stage: "deliver" })) });
    expect(block("Инструкция").textContent).toContain("Закон читается");
  });

  // Scenario: ui/stage-window / Причина на месте инструкции
  test.each<[LawTrouble, string[]]>([
    [{ reason: "fileMissing" }, ["Файла work.md нет в коммите закона"]],
    [{ reason: "outsideLaw" }, ["Путь work.md выходит из папки закона"]],
    [{ reason: "notText" }, ["Файл work.md не текст"]],
    [{ reason: "tooLarge" }, ["Файл work.md больше 1 000 000 байт"]],
    [
      { reason: "gitFailed", message: "fatal: сбой" },
      ["Git не дал прочитать закон", "fatal: сбой"],
    ],
    [{ reason: "gitFailed", message: "" }, ["Git не дал прочитать закон"]],
    [{ reason: "gitSilent" }, ["Git не дал прочитать закон", "Git не ответил за 30 секунд"]],
    [{ reason: "gitMissing" }, ["Git не дал прочитать закон", "Программа git не найдена"]],
    [{ reason: "cloneNotChosen" }, ["Git не дал прочитать закон", "Клон не выбран"]],
  ])("Причина %j", async (trouble, words) => {
    await openInstructions(unknown(trouble));
    const lines = [...block("Инструкция").querySelectorAll("p")];
    expect(lines.map(({ textContent }) => textContent)).toEqual(words);
  });
});

describe("Файл по ссылке", () => {
  const linked = known("Прочитай `docs/a.md`", ["docs/a.md"]);
  const answerWith = (files: Record<string, LawFile>) =>
    vi.fn<OfficeRequests["readLawFile"]>(
      async ({ path }) => files[path] ?? { outcome: "noAnswer" as const },
    );
  const openLink = async (user: { click: (target: Element) => Promise<void> }, name: string) =>
    user.click(await inWindow().findByRole("link", { name }));

  // Scenario: ui/stage-window / Переход к файлу и назад
  test("Из файла человек переходит ко второму и возвращается к развёрнутым разделам", async () => {
    const readLawFile = answerWith({
      "docs/a.md": { isLaw: false, text: known("Дальше `docs/b.md`", ["docs/b.md"]) },
      "docs/b.md": { isLaw: false, text: known("Конец") },
    });
    const { user } = await openInstructions(linked, { readLawFile });
    await openLink(user, "docs/a.md");
    expect(headings(3)).toEqual(["docs/a.md"]);
    expect(document.activeElement).toBe(fold("Назад"));
    await openLink(user, "docs/b.md");
    expect(headings(3)).toEqual(["docs/b.md"]);
    await user.click(fold("Назад"));
    expect(headings(3)).toEqual(["docs/a.md"]);
    await user.click(fold("Назад"));
    expect(isUnfolded("Гном-работник")).toBe(true);
    expect(isUnfolded("Инструкция")).toBe(true);
    expect(isUnfolded("Контроль качества")).toBe(false);
    const wish = { factory: factory("bakery"), commit: firstCommit };
    expect(readLawFile.mock.calls).toEqual([
      [{ ...wish, path: "docs/a.md" }],
      [{ ...wish, path: "docs/b.md" }],
    ]);
  });

  // Scenario: observation/law-reading / Раздел развернули дважды
  test("Прочитанный файл второй раз не просят, а непрочитанный просят", async () => {
    const readLawFile = answerWith({
      "docs/a.md": { isLaw: false, text: known("Готово") },
      "docs/no.md": { isLaw: false, text: unknown({ reason: "gitSilent" }) },
    });
    const both = known("`docs/a.md` `docs/no.md`", ["docs/a.md", "docs/no.md"]);
    const { user } = await openInstructions(both, { readLawFile });
    const visit = async (path: string) => {
      await openLink(user, path);
      await user.click(fold("Назад"));
    };
    await visit("docs/a.md");
    await visit("docs/a.md");
    await visit("docs/no.md");
    await visit("docs/no.md");
    expect(readLawFile.mock.calls.map(([{ path }]) => path)).toEqual([
      "docs/a.md",
      "docs/no.md",
      "docs/no.md",
    ]);
  });

  // Scenario: ui/stage-window / Пометка у файла вне закона
  test.each([
    ["вне закона", false, 1],
    ["из закона", true, 0],
  ])("Открыт файл %s", async (_case, isLaw, lines) => {
    const readLawFile = answerWith({ "docs/a.md": { isLaw, text: known("Готово") } });
    const { user } = await openInstructions(linked, { readLawFile });
    await openLink(user, "docs/a.md");
    await inWindow().findByText("Готово");
    expect(inWindow().queryAllByText(/^Этот файл не входит в закон/)).toHaveLength(lines);
  });

  // Scenario: ui/stage-window / Файл не в разметке Markdown
  test("Файл не в разметке показан знак в знак, а пути в нём остаются ссылками", async () => {
    const script = "# не заголовок\n  cat `docs/b.md` и `docs/no.md`\n";
    const readLawFile = answerWith({
      "run.sh": { isLaw: true, text: known(script, ["docs/b.md"]) },
      "docs/b.md": { isLaw: true, text: known("Конец") },
    });
    const { user } = await openInstructions(known("`run.sh`", ["run.sh"]), { readLawFile });
    await openLink(user, "run.sh");
    await inWindow().findByText(/не заголовок/);
    expect(screen.getByRole("dialog").querySelector("pre")?.textContent).toBe(script);
    expect(inWindow().getAllByRole("link")).toHaveLength(1);
    await openLink(user, "docs/b.md");
    expect(await inWindow().findByText("Конец")).toBeDefined();
  });

  // Scenario: ui/stage-window / Файл не в разметке Markdown
  test("Путь без кавычек в файле не в разметке ссылкой не становится", async () => {
    const list = known("docs/b.md", ["docs/b.md"]);
    const readLawFile = answerWith({ "list.txt": { isLaw: true, text: list } });
    const { user } = await openInstructions(known("`list.txt`", ["list.txt"]), { readLawFile });
    await openLink(user, "list.txt");
    expect(await inWindow().findByText("docs/b.md")).toBeDefined();
    expect(inWindow().queryAllByRole("link")).toEqual([]);
  });

  // Scenario: ui/stage-window / Файл по ссылке не прочитан
  test.each<[LawFile | undefined, string]>([
    [
      { isLaw: false, text: unknown({ reason: "tooLarge" }) },
      "Файл docs/a.md больше 1 000 000 байт",
    ],
    [undefined, "Приложение не ответило. Попробуйте ещё раз."],
  ])("Файл не прочитан: %j", async (answer, words) => {
    const readLawFile = answerWith(answer ? { "docs/a.md": answer } : {});
    const { user } = await openInstructions(linked, { readLawFile });
    await openLink(user, "docs/a.md");
    expect(await inWindow().findByText(words)).toBeDefined();
    expect(fold("Назад")).toBeDefined();
  });
});

describe("Новый коммит при открытом окне", () => {
  const news = "В ветке для новых задач появился новый коммит";
  const stage = { purpose: "Старая цель", ...instructed };

  // Scenario: ui/stage-window / Закон сменился при открытом окне
  test("Ветка сдвинулась дважды: строка одна, а кнопка показывает самый новый закон", async () => {
    const { user, update } = await openStage(stage);
    expect(inWindow().queryByText(news)).toBeNull();
    await user.click(fold("Цель"));
    update({ pipelines: lawWith({ purpose: "Средняя цель" }, nextCommit) });
    update({ pipelines: lawWith({ purpose: "Новая цель" }, "5".repeat(40)) });
    expect(inWindow().getAllByText(news)).toHaveLength(1);
    expect(inWindow().getByText("Старая цель")).toBeDefined();
    await user.click(fold("Показать новый закон"));
    expect(inWindow().getByText("Новая цель")).toBeDefined();
    expect(inWindow().queryByText(news)).toBeNull();
  });

  // Scenario: ui/stage-window / Человек просит показать новый закон
  test("Открыт файл по ссылке: окно возвращается к разделам, а развёрнутое остаётся", async () => {
    const readLawFile = async () => ({ isLaw: true, text: known("Файл") });
    const linked = known("`docs/a.md`", ["docs/a.md"]);
    const page = await openInstructions(
      linked,
      { readLawFile },
      { ...stage, arbiter: plainArbiter() },
    );
    await page.user.click(fold("Гном-арбитр"));
    await page.user.click(await inWindow().findByRole("link"));
    page.update({ pipelines: lawWith(stage, nextCommit) });
    await page.user.click(fold("Показать новый закон"));
    expect(headings(3)).toEqual(["Цель", "Гном-работник", "Контроль качества"]);
    expect(isUnfolded("Гном-работник")).toBe(true);
    expect(isUnfolded("Инструкция")).toBe(true);
    expect(block("Инструкция").textContent).toContain("Закон читается");
  });

  // Scenario: ui/stage-window / Человек просит показать новый закон
  test("Приложение узнаёт, что окно показывает другой коммит", async () => {
    const showStage = vi.fn();
    const requests = { showStage };
    const page = await openStage(stage, "ru", { requests });
    page.update({ pipelines: lawWith(stage, nextCommit) });
    expect(showStage).toHaveBeenCalledTimes(1);
    await page.user.click(fold("Показать новый закон"));
    expect(showStage).toHaveBeenLastCalledWith({
      factory: factory("bakery"),
      stage: "specify",
      commit: nextCommit,
      files: ["work.md"],
    });
  });

  // Scenario: ui/stage-window / Этапа нет в новом законе
  test("Этап переименован: показать новый закон нельзя", async () => {
    const { update } = await openStage(stage);
    const renamed = { ...knownPipeline(["describe"]), commit: nextCommit };
    update({ pipelines: pipelinesOf([factory("bakery"), renamed]) });
    await act(async () => undefined);
    expect(inWindow().getByText("В новом законе этого этапа нет")).toBeDefined();
    expect(inWindow().queryByRole("button", { name: "Показать новый закон" })).toBeNull();
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("Этап 1. specify");
  });
});
