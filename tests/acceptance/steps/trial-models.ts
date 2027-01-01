import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import type { TrialModels } from "../../fixtures/trial-models.ts";
import { Given, type ModelContents, type ModelLicense, Then, When } from "../scenario-test.ts";

function buildAll(trialModels: TrialModels) {
  const { exitCode, output } = trialModels.build();
  expect(exitCode, output).toBe(0);
}

Given("в пробной папке моделей есть описания моделей {values}", ({ trialModels }, names) => {
  for (const name of names as string[]) trialModels.describe(name);
});

Given(
  "в пробном проекте есть описания моделей {values}",
  ({ trialModels, checkedProject, commitChecks }, names: string[]) => {
    for (const name of names) trialModels.describe(name);
    commitChecks.run = () => checkedProject.checks.run("check-commit");
  },
);

Given("модели пробной папки собраны", ({ trialModels, builtBefore }) => {
  buildAll(trialModels);
  builtBefore.remember();
});

Given("модели пробного проекта собраны", ({ trialModels }) => buildAll(trialModels));

Given(
  "в описании модели {value} изменён цвет части {value}",
  ({ trialModels }, model: string, part: string) => {
    expect(trialModels.find(model).parts).toHaveProperty(part);
    trialModels.change(model, ({ parts }) => ({ parts: { ...parts, [part]: [0.9, 0.1, 0.1] } }));
  },
);

Given("в описании модели {value} изменён только комментарий", ({ trialModels }, model: string) => {
  trialModels.editComment(model);
});

Given("модель {value} называется {text}", ({ trialModels }, model: string, title: string) => {
  trialModels.change(model, () => ({ title }));
});

Given(
  "описание модели {value} называет кость {value}, которой нет в скелете",
  ({ trialModels }, model: string, bone: string) => {
    trialModels.change(model, () => ({ bone }));
  },
);

Given(
  "описание модели {value} называет {modelContents}",
  ({ trialModels }, model: string, { parts, motion, material }: ModelContents) => {
    trialModels.change(model, () => ({
      material,
      parts: Object.fromEntries(parts.map((part, index) => [part, [0.3, 0.2 * index, 0.5]])),
      motions: [motion],
    }));
  },
);

Given("описание модели {value} не называет ни одного движения", ({ trialModels }, model) => {
  trialModels.change(model as string, () => ({ motions: [] }));
});

Given(
  "в описание модели {value} добавлено движение {value}",
  ({ trialModels }, model: string, motion: string) => {
    trialModels.change(model, ({ motions }) => ({ motions: [...motions, motion] }));
  },
);

Given(
  "из описания модели {value} убрана часть {value}",
  ({ trialModels }, model: string, part: string) => {
    expect(trialModels.find(model).parts).toHaveProperty(part);
    trialModels.change(model, ({ parts: { [part]: _, ...parts } }) => ({ parts }));
  },
);

Given(
  "описание модели {value} называет лицензию {modelLicense}",
  ({ trialModels }, model: string, license: ModelLicense) =>
    trialModels.change(model, () => license),
);

Given("описание модели {value} не называет лицензию", ({ trialModels }, model: string) => {
  trialModels.change(model, () => ({ license: undefined }));
});

Given(
  "в описании модели {value} лицензия источника движений заменена на {value}",
  ({ trialModels }, model: string, license: string) => {
    expect(trialModels.find(model).origin?.license).not.toBe(license);
    trialModels.change(model, ({ origin }) => ({ origin: { ...origin, license } }));
  },
);

Given("браузера, который сжимает картинки, нет", ({ trialModels }) => trialModels.loseBrowser());

Given("файл готовой модели {value} изменён мимо сборки", ({ trialModels }, model: string) => {
  appendFileSync(trialModels.modelFile(model), "!");
});

Given("файл готовой модели {value} удалён", ({ trialModels }, model: string) => {
  trialModels.removeModel(model);
});

Given("в папке готовых моделей лежит лишний файл {value}", ({ trialModels }, file: string) => {
  writeFileSync(join(trialModels.root, "built", file), "лишний");
});

Given("опись повреждена", ({ trialModels }) => {
  const text = readFileSync(trialModels.inventoryFile, "utf8");
  writeFileSync(trialModels.inventoryFile, text.slice(0, text.length / 2));
});

When("агент запускает сборку моделей", ({ trialModels, lastCheck }) => {
  Object.assign(lastCheck, trialModels.build());
});

When("агент запускает сборку модели {value}", ({ trialModels, lastCheck }, model: string) => {
  Object.assign(lastCheck, trialModels.build(model));
});

When("агент запускает черновую сборку модели {value}", ({ trialModels, lastCheck }, model) => {
  Object.assign(lastCheck, trialModels.build("--draft", model as string));
});

When("агент запускает сверку описи", ({ trialModels, lastCheck }) => {
  Object.assign(lastCheck, trialModels.check());
});

Then("сборка удалась", ({ lastCheck }) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(0);
});

Then("сборка не удалась", ({ lastCheck }) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(1);
});

Then("сверка проходит", ({ lastCheck }) => {
  expect(lastCheck).toEqual({ exitCode: 0, output: "Опись совпадает с моделями\n" });
});

Then("сверка не проходит", ({ lastCheck }) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(1);
});

Then(/^(?:сборка|сверка) сообщает «(.*)»$/, ({ lastCheck }, message: string) => {
  expect(lastCheck.output.split("\n")).toContain(message);
});

Then("сборка не сообщает {message}", ({ lastCheck }, message: string) => {
  expect(lastCheck.exitCode, lastCheck.output).toBe(0);
  expect(lastCheck.output).not.toContain(message);
});

Then(
  "сборка пишет строку о модели {value} с названием {text}, размером, числом треугольников и временем",
  ({ lastCheck }, model: string, title: string) => {
    const size = String.raw`\d+,\d\d МБ, \d+ тыс\. треугольников, \d+,\d с`;
    expect(lastCheck.output).toMatch(new RegExp(`^${model} «${title}»: ${size}$`, "m"));
  },
);

Then("сборка не пишет строку о модели {value}", ({ lastCheck }, model: string) => {
  expect(lastCheck.output).toContain(" МБ, ");
  expect(lastCheck.output).not.toMatch(new RegExp(`^${model} «`, "m"));
});
