import { expect } from "@playwright/test";
import { Given } from "../scenario-test.ts";

Given("в пробном проекте есть возможности {values}", ({ checkedProject }, names: string[]) => {
  for (const name of names) checkedProject.capabilities.add(name);
});

Given(
  "у возможности {value} {int} сценария/сценариев",
  ({ checkedProject }, capability: string, count: number) => {
    checkedProject.capabilities.add(capability, count);
  },
);

Given(
  "требование возможности {value} помечено в {value}",
  ({ checkedProject }, capability: string, path: string) => {
    checkedProject.files.mark(capability, path);
  },
);

Given("{value} берёт {value}", ({ checkedProject }, path: string, imported: string) => {
  checkedProject.files.connect(path, imported);
});

Given(
  "изменение {value} описывает возможность {value}",
  ({ checkedProject }, change: string, capability: string) => {
    checkedProject.capabilities.addChange(change, capability);
  },
);

Given("агент изменил {value}", ({ checkedProject }, path: string) => {
  checkedProject.agent.edit(path);
});

Given("агент удалил {value}", ({ checkedProject }, path: string) => {
  expect(checkedProject.files.has(path)).toBe(true);
  checkedProject.agent.remove(path);
});

Given("агент отметил задачу в {value}", ({ checkedProject }, path: string) => {
  expect(checkedProject.files.textOf(path)).toContain("- [ ]");
  checkedProject.agent.edit(path, (text) => text.replace("- [ ]", "- [x]"));
});

Given("ни один файл не отличается от последнего коммита", ({ checkedProject }) => {
  expect(checkedProject.history.hasCommit).toBe(true);
});

Given("папка проекта не является хранилищем Git", ({ checkedProject }) => {
  checkedProject.history.hasRepository = false;
});

Given("в хранилище ещё нет ни одного коммита", ({ checkedProject }) => {
  checkedProject.history.hasCommit = false;
});

Given(
  "файл {value} содержит ошибку, из-за которой импорты не читаются",
  ({ checkedProject }, path: string) => {
    checkedProject.agent.edit(path, () => 'import { ring from "./sound.ts";\n');
  },
);

Given("в ветке относительно `main` изменён только {value}", ({ checkedProject }, path: string) => {
  checkedProject.history.isInBranch = true;
  checkedProject.agent.edit(path);
});

Given("в хранилище нет ветки `main`", ({ checkedProject }) => {
  checkedProject.history.mainBranch = "trunk";
});

Given(
  "сценарий {text} возможности {value} падает",
  ({ checkedProject }, scenario: string, capability: string) => {
    checkedProject.capabilities.addFailingScenario(capability, scenario);
  },
);
