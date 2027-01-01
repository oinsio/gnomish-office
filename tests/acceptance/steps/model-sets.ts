import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import type { Application } from "../application.ts";
import { builtFolder } from "../built-inventory.ts";
import {
  addSet,
  changeCoatNames,
  changeCoats,
  changePassport,
  changePhrases,
  modelContents,
  motionInFile,
  nameMotion,
  phrasesOf,
  removePassport,
  removeSetTexts,
} from "../model-set-files.ts";
import { Given, type NamedPassport, Then } from "../scenario-test.ts";

Given(
  "в наборе {value} нет паспорта роли {value}",
  ({ application }, set: string, role: string) => {
    application.changes.edits.push(removePassport(set, role));
  },
);

Given(
  "паспорт роли {value} набора {value} называет файл, которого нет в папке набора",
  ({ application }, role: string, set: string) => {
    application.changes.edits.push(changePassport(set, role, { file: "missing.glb" }));
  },
);

Given(
  "в паспорте роли {value} набора {value} лицензия не названа",
  ({ application }, role: string, set: string) => {
    application.changes.edits.push(changePassport(set, role, { license: undefined }));
  },
);

Given(
  "в паспорте роли {value} набора {value} лицензия названа {value}",
  ({ application }, role: string, set: string, license: string) => {
    application.changes.edits.push(changePassport(set, role, { license }));
  },
);

Given(
  "в паспорте роли {passport} для действия {value} названо движение",
  ({ application }, passport: NamedPassport, action: string) => {
    application.changes.edits.push(nameMotion(passport, action, { motion: "Idle" }));
  },
);

Given(
  "в паспорте роли {passport} для действия {value} названо движение, которое есть в файле модели",
  ({ application }, passport: NamedPassport, action: string) => {
    const motion = motionInFile(passport);
    application.changes.edits.push(nameMotion(passport, action, { motion }));
  },
);

Given(
  "в паспорте роли {passport} для действия {value} названо движение {value}, которого нет в файле модели",
  ({ application }, passport: NamedPassport, action: string, motion: string) => {
    application.changes.edits.push(nameMotion(passport, action, { motion }));
  },
);

Given(
  "в паспорте роли {passport} для действия {value} названа часть {value}, которой нет в файле модели",
  ({ application }, passport: NamedPassport, action: string, part: string) => {
    application.changes.edits.push(nameMotion(passport, action, { motion: "Idle", part }));
  },
);

Given("в наборе {value} у котёнка нет ни одного окраса", ({ application }, set: string) => {
  application.changes.edits.push(changeCoats(set, () => []));
});

Given(
  "в наборе {value} два окраса имеют код {value}",
  ({ application }, set: string, code: string) => {
    application.changes.edits.push(
      changeCoats(set, (coats) =>
        coats.map((coat, index) => (index === 0 ? { ...coat, code } : coat)),
      ),
    );
  },
);

Given("в наборе {value} нет файла окраса {value}", ({ application }, set: string, code: string) => {
  application.changes.edits.push(
    changeCoats(set, (coats) =>
      coats.map((coat) => (coat.code === code ? { ...coat, file: "missing.glb" } : coat)),
    ),
  );
});

Given(
  "в наборе {value} у окраса {value} нет английского названия",
  ({ application }, set: string, code: string) => {
    application.changes.edits.push(
      changeCoatNames(set, (names) => {
        delete names[code];
      }),
    );
  },
);

/** Английское название окраса: код с большой буквы. */
const nameOfCoat = (code: string) => code.charAt(0).toUpperCase() + code.slice(1);

Given(
  "в папку наборов добавлен набор {value} с окрасами {values}",
  ({ application }, set: string, codes: string[]) => {
    application.changes.edits.push(
      addSet(set, nameOfCoat(set)),
      changeCoats(set, (coats) =>
        codes.map((code, index) => ({ license: "own", file: "", ...coats[index], code })),
      ),
      changeCoatNames(set, (names) => {
        for (const code of Object.keys(names)) delete names[code];
        for (const code of codes) names[code] = nameOfCoat(code);
      }),
      removeSetTexts(set, "ru"),
    );
  },
);

Given(
  "в наборе {value} нет английской фразы для состояния {value}",
  ({ application }, set: string, state: string) => {
    application.changes.edits.push(
      changePhrases({ set, language: "en", state }, (phrases) => {
        for (const number of Object.keys(phrases)) delete phrases[number];
      }),
    );
  },
);

Given(
  "в русских фразах набора {value} нет фразы номер {int} для состояния {value}",
  ({ application }, set: string, number: number, state: string) => {
    application.changes.edits.push(
      changePhrases({ set, language: "ru", state }, (phrases) => {
        delete phrases[number];
      }),
    );
  },
);

Given(
  "в русских фразах набора {value} есть фраза номер {int} для состояния {value}",
  ({ application }, set: string, number: number, state: string) => {
    application.changes.edits.push(
      changePhrases({ set, language: "ru", state }, (phrases) => {
        phrases[number] = "Лишняя фраза";
      }),
    );
  },
);

Given(
  "в английских фразах набора {value} для состояния {value} две фразы",
  ({ application: _application }, set: string, state: string) => {
    expect(phrasesOf(set, state)).toHaveLength(2);
  },
);

Given("наборы {values} такие, как в репозитории", ({ application }, sets: string[]) => {
  expect(application.changes.edits).toEqual([]);
  for (const set of sets) expect(existsSync(`src/scene/model-sets/${set}`)).toBe(true);
});

Given(
  "в приложение добавлена папка полного набора {value} с названием {text}",
  ({ application }, code: string, name: string) => {
    application.changes.edits.push(addSet(code, name));
  },
);

Given(
  "в наборе {value} нет фраз языка {value}",
  ({ application: _application }, set: string, language: string) => {
    expect(existsSync(`src/scene/model-sets/${set}/locales`)).toBe(true);
    expect(existsSync(`src/scene/model-sets/${set}/locales/${language}.json`)).toBe(false);
  },
);

/** Диалекты, которые добавил сценарий: их файлы называются `ru-x-gnome.json`. */
const dialectsOf = (application: Application) =>
  [...application.locales.keys()]
    .filter((file) => file.includes("-x-"))
    .map((file) => file.replace(".json", ""));

Given("в наборе {value} нет фраз этого диалекта", ({ application }, set: string) => {
  const dialects = dialectsOf(application);
  expect(dialects).toHaveLength(1);
  for (const dialect of dialects) application.changes.edits.push(removeSetTexts(set, dialect));
});

/** Обрывает загрузку моделей с таким содержимым. Имена файлов сборка меняет. */
const blockModels = (page: Page, models: Buffer[]) =>
  page.route(/\.glb$/, async (route) => {
    const response = await route.fetch();
    const body = await response.body();
    if (models.some((model) => model.equals(body))) await route.abort();
    else await route.fulfill({ response });
  });

Given("файлы моделей набора {value} не загружаются", ({ page }, set: string) => {
  const models = modelContents(set);
  expect(models.length).toBeGreaterThan(0);
  return blockModels(page, models);
});

Given("файл готовой модели {value} не загружается", ({ page }, model: string) =>
  blockModels(page, [readFileSync(join(builtFolder, `${model}.glb`))]),
);

/** Строки вывода, в которых есть все эти слова. */
export const outputLines = (output: string, words: string[]) =>
  output.split("\n").filter((line) => words.every((word) => line.includes(word)));

Then(
  "проверки называют набор {value} и роль {value}",
  ({ lastCheck }, set: string, role: string) => {
    expect(outputLines(lastCheck.output, [set, role])).not.toEqual([]);
  },
);

Then(
  "проверки называют набор {value} и окрас {value}",
  ({ lastCheck }, set: string, coat: string) => {
    expect(outputLines(lastCheck.output, [set, coat])).not.toEqual([]);
  },
);

Then(
  "проверки называют набор {value} и состояние {value}",
  ({ lastCheck }, set: string, state: string) => {
    expect(outputLines(lastCheck.output, [set, state])).not.toEqual([]);
  },
);

Then(
  "проверки называют набор {value}, язык {value} и состояние {value}",
  ({ lastCheck }, set: string, language: string, state: string) => {
    const words = [set, `${language}.json`, state];
    expect(outputLines(lastCheck.output, words)).not.toEqual([]);
  },
);

for (const named of ["действие", "движение", "часть", "группу"]) {
  Then(
    `проверки называют набор {value}, роль {value} и ${named} {value}`,
    ({ lastCheck }, set: string, role: string, name: string) => {
      expect(outputLines(lastCheck.output, [set, role, name])).not.toEqual([]);
    },
  );
}
