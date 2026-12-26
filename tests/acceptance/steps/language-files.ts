import { expect } from "@playwright/test";
import en from "../../../src/ui/locales/en.json" with { type: "json" };
import ru from "../../../src/ui/locales/ru.json" with { type: "json" };
import type { Application } from "../application.ts";
import { Given, Then, When } from "../scenario-test.ts";

/** Файл языка без текстов. `changed` заменяет поля его описания. */
const languageFile = (code: string, changed: object = {}) => ({
  _meta: { code, name: code, nativeName: code, baseLanguage: code, emoji: "🏳️", ...changed },
});
type Texts = Record<string, Record<string, string>>;
const dialectName = "Гномий";

Given("в приложении {int} языков", ({ application }, count: number) => {
  const others = ["cs", "es", "fi", "fr", "it", "ja", "pl"];
  for (const code of others) application.locales.set(`${code}.json`, languageFile(code));
  // Вместе с английским, русским и языком из следующего шага.
  expect(others.length + 3).toBe(count);
});

Given(
  "среди них есть {value} с английским названием {value} и кодом {value}",
  ({ application }, shown: string, name: string, code: string) => {
    const [emoji, nativeName] = shown.split(" ");
    application.locales.set(`${code}.json`, languageFile(code, { name, nativeName, emoji }));
  },
);

Given(
  "в приложение добавлен файл {value} с названием {value} и эмодзи {value}",
  ({ application }, file: string, nativeName: string, emoji: string) => {
    application.locales.set(file, languageFile(file.replace(".json", ""), { nativeName, emoji }));
  },
);

Given("остальной код прежний", ({ application }) => {
  const { locales, edits } = application.changes;
  expect(locales.size + edits.length).toBe(1);
});

Given("в файле {value} нет поля {value}", ({ application }, file: string, field: string) => {
  application.locales.set(file, languageFile(file.replace(".json", ""), { [field]: undefined }));
});

Given("в приложении есть диалект с основным языком {value}", ({ application }, base: string) => {
  const code = `${base}-x-gnome`;
  application.locales.set(
    `${code}.json`,
    languageFile(code, { nativeName: dialectName, baseLanguage: base }),
  );
});

Given("в диалекте нет текста {text}", ({ application }, text: string) => {
  expect(JSON.stringify([...application.locales.values()])).not.toContain(text);
});

Given(
  "ни в диалекте, ни в {value} нет текста, который по-английски звучит {text}",
  ({ application }, base: string, text: string) => {
    expect(text).toBe(en.connection.connected);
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

Given("человек выбрал этот диалект", async ({ site }) => {
  await site.chooseLanguage(dialectName);
  await site.close();
});

Given("в приложение добавлен полный файл языка {value}", ({ application }, file: string) => {
  application.locales.set(file, { ...en, ...languageFile(file.replace(".json", "")) });
});

When("человек выбирает этот диалект", async ({ site }) => {
  await site.chooseLanguage(dialectName);
});

When("агент запускает проверки перед коммитом", ({ localeChecks }) => {
  localeChecks.run();
});

Then("проверки не проходят", ({ localeChecks }) => {
  expect(localeChecks.lastRun().exitCode).toBe(1);
});

Then("проверки проходят", ({ localeChecks }) => {
  const { exitCode, output } = localeChecks.lastRun();
  expect(exitCode, output).toBe(0);
});

Then(
  "проверки называют файл {value} и текст {value}",
  ({ localeChecks }, file: string, name: string) => {
    const lines = localeChecks.lastRun().output.split("\n");
    expect(lines.filter((line) => line.includes(file) && line.includes(name))).not.toEqual([]);
  },
);

Then(
  "проверки называют файл {value} и поле {value}",
  ({ localeChecks }, file: string, field: string) => {
    expect(localeChecks.lastRun().output).toContain(file);
    expect(localeChecks.lastRun().output).toContain(field);
  },
);
