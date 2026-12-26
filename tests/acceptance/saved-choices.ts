import type { Page } from "@playwright/test";
import type { Application } from "./application.ts";

/** То, что приложение хранит в браузере человека. */
export function createSavedChoices(page: Page, application: Application) {
  const saved = new Map<string, unknown>();

  /** Записывает выбор так, будто человек сделал его раньше и закрыл страницу. */
  async function saveText(name: string, text: string) {
    await application.start();
    // Здесь нет страницы приложения, поэтому сохранённое она прочитает при следующем открытии.
    await page.goto(`${application.address()}/api/health`);
    await page.evaluate(
      ([key = "", value = ""]) => localStorage.setItem(`gnomish-office.${key}`, value),
      [name, text],
    );
    await page.goto("about:blank");
  }

  function save(name: string, value: unknown) {
    saved.set(name, value);
    return saveText(name, JSON.stringify(value));
  }

  /** Что сценарий уже записал под этим именем. */
  const lastSaved = (name: string) => saved.get(name) as string | undefined;

  /** Сохранённое прямо сейчас. Если ничего нет, возвращает `null`. */
  async function read(name: string): Promise<unknown> {
    const text = await page.evaluate((key) => localStorage.getItem(`gnomish-office.${key}`), name);
    return JSON.parse(text ?? "null");
  }

  const readAll = () => page.evaluate(() => JSON.stringify(localStorage));

  return { save, saveText, lastSaved, read, readAll };
}

export type SavedChoices = ReturnType<typeof createSavedChoices>;
