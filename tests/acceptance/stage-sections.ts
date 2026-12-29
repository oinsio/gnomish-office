import { expect, type Locator } from "@playwright/test";
import { usualWaitMs } from "./usual-wait.ts";

const escapeForSearch = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Разделы окна этапа и блоки в них. */
export function createStageSections(window: Locator) {
  const section = (name: string) => window.getByRole("region", { name, exact: true });
  const blockIn = (place: Locator, name: string) => place.getByRole("group", { name, exact: true });
  /** Раздел окна или вложенный блок с этим названием. */
  const placeOf = (name: string) => section(name).or(block(name));
  /** Блок с этим названием в любом месте окна. */
  const block = (name: string) => blockIn(window, name);
  /** Проверка названа вместе с номером и тем, кто её ведёт: `1. котёнок: Все тесты проходят`. */
  const check = (name: string) =>
    window.getByRole("group", { name: new RegExp(`^\\d+\\. .*: ${escapeForSearch(name)}$`) });

  /** Кнопка в заголовке стоит первой, а кнопки вложенных блоков после неё. */
  const titleOf = (fold: Locator) => fold.getByRole("button").first();
  const lineOf = (fold: Locator) => fold.locator(".fold-title").first().locator(".fold-line");

  const expectUnfolded = (fold: Locator) =>
    expect(titleOf(fold)).toHaveAttribute("aria-expanded", "true");
  const expectFolded = (fold: Locator) =>
    expect(titleOf(fold)).toHaveAttribute("aria-expanded", "false");

  async function unfold(fold: Locator) {
    await expectFolded(fold);
    await titleOf(fold).click();
    await expectUnfolded(fold);
  }

  async function foldUp(fold: Locator) {
    await expectUnfolded(fold);
    await titleOf(fold).click();
    await expectFolded(fold);
  }

  /** Блок виден только в развёрнутом разделе, поэтому раздел разворачиваем первым. */
  async function unfoldBlock(sectionName: string, name: string) {
    const place = section(sectionName);
    if ((await titleOf(place).getAttribute("aria-expanded")) === "false") await unfold(place);
    await unfold(blockIn(place, name));
  }

  const expectText = (place: Locator, text: string, timeout = usualWaitMs) =>
    expect(place).toContainText(text, { timeout });

  /** В развёрнутом месте нет блока с этим названием. */
  async function expectNoBlock(place: Locator, name: string) {
    await expectUnfolded(place);
    await expect(blockIn(place, name)).toHaveCount(0);
  }

  const setting = (place: Locator, name: string) =>
    place.locator(".law-settings > li").filter({
      has: window.page().locator(".setting-name").getByText(name, { exact: true }),
    });

  /** Файл, который окно показывает вместо разделов. */
  const file = (path: string) => window.getByRole("region", { name: path, exact: true });

  const linkIn = (place: Locator, text: string) =>
    place.getByRole("link", { name: text, exact: true });

  /** Один файл бывает назван дважды. Все ссылки на него ведут туда же. */
  const openLink = (place: Locator, text: string) => linkIn(place, text).first().click();

  return {
    ...{ file, linkIn, openLink },
    ...{ section, block, blockIn, placeOf, check, setting, titleOf, lineOf },
    ...{ expectFolded, expectUnfolded, unfold, foldUp, unfoldBlock },
    ...{ expectText, expectNoBlock },
    names: window.getByRole("heading", { level: 3 }),
    checks: section("Контроль качества").getByRole("heading", { level: 4 }),
  };
}
