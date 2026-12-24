import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { expect } from "@playwright/test";
import en from "../../../src/ui/locales/en.json" with { type: "json" };
import ru from "../../../src/ui/locales/ru.json" with { type: "json" };
import type { Application } from "../application.ts";
import { copyWithLocales } from "../application-build.ts";
import { Given, Then, When } from "../scenario-test.ts";
import type { Site } from "../site.ts";

const meta = (code: string, changed: object = {}) => ({
  _meta: { code, name: code, nativeName: code, baseLanguage: code, emoji: "🏳️", ...changed },
});
type Texts = Record<string, Record<string, string>>;
const dialect = "Гномий";
const connected: Record<string, string> = {
  en: en.connection.connected,
  ru: ru.connection.connected,
};

async function openLanguages(site: Site) {
  if (!site.isOpen()) await site.visit("/settings");
  await site.languageRow.click();
}

async function chooseLanguage(site: Site, name: string) {
  await openLanguages(site);
  await site.options.filter({ hasText: name }).click();
}

Given("браузер настроен на языки {values}", async ({ page }, languages: string[]) => {
  await page.addInitScript((preferred) => {
    Object.defineProperty(navigator, "languages", { get: () => preferred });
  }, languages);
});

Given("человек раньше выбрал язык {value}", async ({ site }, name: string) => {
  await chooseLanguage(site, name);
  await site.close();
});

Given("человек ещё не выбирал язык", ({ site }) => {
  expect(site.isOpen()).toBe(false);
});

Given("в браузере сохранён выбор языка {value}", async ({ page }, code: string) => {
  await page.addInitScript((saved) => {
    localStorage.setItem("gnomish-office.language", JSON.stringify(saved));
  }, code);
});

Given("в приложении нет языка {value}", ({ application }, code: string) => {
  expect(application.locales.has(`${code}.json`)).toBe(false);
  expect(existsSync(`src/ui/locales/${code}.json`)).toBe(false);
});

Given("браузер запрещает странице хранить данные", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => {
        throw new DOMException("Хранить нельзя", "SecurityError");
      },
    });
  });
});

Given("интерфейс на языке {value}", async ({ page, site }, code: string) => {
  await site.visit("/settings");
  await expect(page.locator("html")).toHaveAttribute("lang", code);
});

Given("в приложении {int} языков", ({ application }, count: number) => {
  const others = ["cs", "es", "fi", "fr", "it", "ja", "pl"];
  for (const code of others) application.locales.set(`${code}.json`, meta(code));
  // Вместе с английским, русским и языком из следующего шага.
  expect(others.length + 3).toBe(count);
});

Given(
  "среди них есть {value} с английским названием {value} и кодом {value}",
  ({ application }, shown: string, name: string, code: string) => {
    const [emoji, nativeName] = shown.split(" ");
    application.locales.set(`${code}.json`, meta(code, { name, nativeName, emoji }));
  },
);

Given(
  "в приложение добавлен файл {value} с названием {value} и эмодзи {value}",
  ({ application }, file: string, nativeName: string, emoji: string) => {
    application.locales.set(file, meta(file.replace(".json", ""), { nativeName, emoji }));
  },
);

Given("остальной код прежний", ({ application }) => {
  expect(application.locales.size).toBe(1);
});

Given("в файле {value} нет поля {value}", ({ application }, file: string, field: string) => {
  application.locales.set(file, meta(file.replace(".json", ""), { [field]: undefined }));
});

Given("в приложении есть диалект с основным языком {value}", ({ application }, base: string) => {
  const code = `${base}-x-gnome`;
  application.locales.set(`${code}.json`, meta(code, { nativeName: dialect, baseLanguage: base }));
});

Given("в диалекте нет текста {text}", ({ application }, text: string) => {
  expect(JSON.stringify([...application.locales.values()])).not.toContain(text);
});

Given(
  "ни в диалекте, ни в {value} нет текста, который по-английски звучит {text}",
  ({ application }, base: string, text: string) => {
    expect(text).toBe(connected.en);
    expect(base).toBe("ru");
    application.locales.set("ru.json", { ...ru, connection: undefined });
  },
);

/** Тексты языка вместе с правками, которые сценарий внёс раньше. */
const textsOf = (application: Application, file: string) =>
  structuredClone(application.locales.get(file) ?? { "en.json": en, "ru.json": ru }[file]) as Texts;

function changeText(application: Application, file: string, change: (texts: Texts) => void) {
  const texts = textsOf(application, file);
  change(texts);
  application.locales.set(file, texts);
}

function splitName(name: string): [section: string, key: string] {
  const [section = "", key = ""] = name.split(".");
  return [section, key];
}

Given("в файле {value} нет текста {value}", ({ application }, file: string, name: string) => {
  const [section, key] = splitName(name);
  changeText(application, file, (texts) => {
    expect(texts[section]).toHaveProperty(key);
    delete texts[section]?.[key];
  });
});

Given(
  "в файле {value} текст {value} звучит {text}",
  ({ application }, file: string, name: string, text: string) => {
    const [section, key] = splitName(name);
    changeText(application, file, (texts) => {
      expect(texts[section]).toHaveProperty(key);
      texts[section] = { ...texts[section], [key]: text };
    });
  },
);

Given(
  "в файле {value} текст {value} записан в формах {values}",
  ({ application }, file: string, name: string, forms: string[]) => {
    changeText(application, file, (texts) => {
      texts.list = {
        ...texts.list,
        ...Object.fromEntries(forms.map((form) => [`${name}_${form}`, "{{count}}"])),
      };
    });
  },
);

When("человек открывает список языков", async ({ site }) => {
  await openLanguages(site);
});

When("человек выбирает язык {value}", async ({ site }, name: string) => {
  await chooseLanguage(site, name);
});

When("человек выбирает этот диалект", async ({ site }) => {
  await chooseLanguage(site, dialect);
});

const checks = ["run", "--project", "fast", "src/ui/interface-language/locale.test.ts"];

/** Запускает ту часть проверок, которая читает файлы языков. Все вместе они идут слишком долго. */
When("агент запускает проверки перед коммитом", ({ application }) => {
  const copy = copyWithLocales(application.locales);
  application.cleanLater(copy.remove);
  try {
    execFileSync("node_modules/.bin/vitest", checks, { cwd: copy.root, stdio: "pipe" });
    application.remember({ status: 0, body: "" });
  } catch (error) {
    const { status, stdout, stderr } = error as { status: number; stdout: Buffer; stderr: Buffer };
    application.remember({ status, body: `${stdout}${stderr}` });
  }
});

Then("проверки не проходят", ({ application }) => {
  expect(application.lastAnswer().status).toBe(1);
});

Then("проверки проходят", ({ application }) => {
  const { status, body } = application.lastAnswer();
  expect(status, body).toBe(0);
});

Then(
  "проверки называют файл {value} и текст {value}",
  ({ application }, file: string, name: string) => {
    const lines = application.lastAnswer().body.split("\n");
    expect(lines.filter((line) => line.includes(file) && line.includes(name))).not.toEqual([]);
  },
);

Then(
  "проверки называют файл {value} и поле {value}",
  ({ application }, file: string, field: string) => {
    expect(application.lastAnswer().body).toContain(file);
    expect(application.lastAnswer().body).toContain(field);
  },
);

Then("интерфейс на языке {value}", async ({ page }, code: string) => {
  await expect(page.locator("html")).toHaveAttribute("lang", code);
  await expect(page.getByRole("status")).toHaveText(connected[code] ?? "");
});

Then("язык страницы для браузера {value}", async ({ page }, code: string) => {
  await expect(page.locator("html")).toHaveAttribute("lang", code);
});

Then("язык не меняется, пока страница открыта", async ({ page }) => {
  const language = await page.locator("html").getAttribute("lang");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", language ?? "");
  await expect(page.getByRole("status")).toHaveText(connected.en ?? "");
});

Then("вместо {text} страница показывает {text}", async ({ page }, before: string, now: string) => {
  await expect(page.getByText(now, { exact: true })).toBeVisible();
  await expect(page.getByText(before, { exact: true })).toHaveCount(0);
});

Then("на главной странице открыта фабрика {value}", async ({ page, site }, project: string) => {
  await page.getByRole("button", { name: "Back" }).click();
  await expect(site.heading).toHaveText(project);
});
