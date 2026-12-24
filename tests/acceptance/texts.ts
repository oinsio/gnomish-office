import { expect, type Page } from "@playwright/test";

/** Проверяет, что в этой части страницы виден ровно такой текст. */
export const textIn = (area: string) => (page: Page, text: string) =>
  expect(page.locator(area).getByText(text, { exact: true })).toBeVisible();
