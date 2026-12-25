import { expect, type Page } from "@playwright/test";

/** Название фабрики на странице. Обычное имя экземпляра в нём не пишут. */
export const factoryName = (project: string, instance: string) =>
  instance === "default" ? project : `${project} · ${instance}`;

/** Проверяет, что в этой части страницы виден ровно такой текст. */
export const textIn = (area: string) => (page: Page, text: string) =>
  expect(page.locator(area).getByText(text, { exact: true })).toBeVisible();
