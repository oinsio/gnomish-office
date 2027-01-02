import { expect } from "@playwright/test";
import {
  describeChange,
  describeException,
  exceptionsFile,
  specPath,
} from "../../fixtures/checked-capabilities.ts";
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

Given(
  "агент добавил изменение {value}, которое описывает возможность {value}",
  ({ checkedProject }, change: string, capability: string) => {
    for (const { path, text } of describeChange(change, capability)) {
      checkedProject.agent.create(path, text);
    }
  },
);

Given(
  "сценарий {text} возможности {value} записан в исключения",
  ({ checkedProject }, scenario: string, capability: string) => {
    checkedProject.capabilities.addException(capability, scenario);
  },
);

Given(
  "агент убрал сценарий {text} возможности {value} из исключений",
  ({ checkedProject }, scenario: string, capability: string) => {
    checkedProject.agent.replace(exceptionsFile, describeException(capability, scenario), "");
  },
);

Given("код фразы {text} лежит в {value}", ({ checkedProject }, phrase: string, path: string) => {
  checkedProject.addPhraseCode(phrase, path);
});

Given(
  "в сценарии {text} возможности {value} есть фраза {text}",
  ({ checkedProject }, scenario: string, capability: string, phrase: string) => {
    checkedProject.capabilities.addScenario(capability, scenario, phrase);
  },
);

Given(
  "агент изменил текст сценария {text} возможности {value}",
  ({ checkedProject }, scenario: string, capability: string) => {
    const beginning = `#### Scenario: ${scenario}\n- **WHEN** проходит`;
    checkedProject.agent.replace(specPath(capability), `${beginning} минута`, `${beginning} час`);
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
  checkedProject.agent.replace(path, "- [ ]", "- [x]");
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
  checkedProject.editInBranch(path);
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
