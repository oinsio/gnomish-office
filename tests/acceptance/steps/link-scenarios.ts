import { expect } from "@playwright/test";
import { changeFile, type LinkedProject, readySpec } from "../linked-project.ts";
import { Given, Then } from "../scenario-test.ts";

const scenarioHeading = (name: string) => `#### Scenario: ${name}\n`;
const steps = "- **WHEN** человек открывает приложение\n- **THEN** приложение работает\n";

/** Дописывает в конец спецификации сценарий последнего требования. */
function addScenario(project: LinkedProject, spec: string, name: string) {
  project.edit(spec, (text) => `${text}\n${scenarioHeading(name)}${steps}`);
}

const countScenarios = (project: LinkedProject, folder: string) =>
  [...project.files]
    .filter(([path]) => path.startsWith(folder) && !path.includes("/archive/"))
    .flatMap(([, text]) => text.match(/^#### Scenario: /gm) ?? []).length;

/** Добавляет сценарии, пока их не станет столько, сколько назвал сценарий. */
export function fillScenarios(
  project: LinkedProject,
  { folder, spec }: { folder: string; spec: string },
  count: number,
) {
  const present = countScenarios(project, folder);
  expect(present).toBeLessThanOrEqual(count);
  const names = Array.from({ length: count - present }, (_, index) => `Запуск номер ${index + 1}`);
  const added = names.map((name) => `\n${scenarioHeading(name)}${steps}`).join("");
  if (added) project.edit(spec, (text) => text + added);
  return names;
}

Given(
  "в {value} два сценария названы {text}",
  ({ linkedProject }, capability: string, name: string) => {
    expect(linkedProject.files.get(readySpec(capability))).toContain(scenarioHeading(name));
    addScenario(linkedProject, readySpec(capability), name);
  },
);

const newCapability = (name: string) => `# Работа фабрики

## Requirements

### Requirement: Запуск фабрики
Приложение должно (MUST) запускать фабрику.

**Implements**: FR1 of launch-app

${scenarioHeading(name)}${steps}`;

Given("сценарий {text} есть в {value}", ({ linkedProject }, name: string, capability: string) => {
  const path = readySpec(capability);
  if (!linkedProject.files.has(path)) linkedProject.files.set(path, newCapability(name));
  expect(linkedProject.files.get(path)).toContain(scenarioHeading(name));
});

Given(
  "изменение {value} правит требование со сценарием {text}",
  ({ linkedProject }, change: string, name: string) => {
    linkedProject.files.set(
      changeFile(change, "specs/app/launch/spec.md"),
      `# Запуск

## MODIFIED Requirements

### Requirement: Запуск одной командой
Приложение должно (MUST) запускаться одной короткой командой.

**Implements**: FR1 of launch-app

${scenarioHeading(name)}${steps}`,
    );
  },
);

Given("в изменении {value} {int} сценариев", ({ linkedProject }, change: string, count: number) => {
  const spec = changeFile(change, "specs/app/bell/spec.md");
  fillScenarios(linkedProject, { folder: changeFile(change, ""), spec }, count);
});

const unmarked = "- [ ] ";
const marked = "- [x] ";

Given("в изменении {value} не отмечена ни одна задача", ({ linkedProject }, change: string) => {
  const tasks = linkedProject.files.get(changeFile(change, "tasks.md"));
  expect(tasks).toContain(unmarked);
  expect(tasks).not.toContain(marked);
});

Given("в изменении {value} отмечены все задачи", ({ linkedProject }, change: string) => {
  linkedProject.edit(changeFile(change, "tasks.md"), (text) => text.replaceAll(unmarked, marked));
});

Given("отмечена задача, которая называет сценарий {text}", ({ linkedProject }, name: string) => {
  linkedProject.edit(changeFile("add-bell", "tasks.md"), (text) =>
    text.replace(/^- \[ \] .*$/gm, (task) =>
      task.includes(`«${name}»`) ? task.replace(unmarked, marked) : task,
    ),
  );
});

Given(
  "в `.openspec.yaml` изменения {value} стоит {value}",
  ({ linkedProject }, change: string, setting: string) => {
    linkedProject.edit(changeFile(change, ".openspec.yaml"), (text) => `${text}${setting}\n`);
    linkedProject.files.delete(changeFile(change, "specs/app/bell/spec.md"));
    // Без спецификаций задачи не называют сценариев.
    linkedProject.edit(changeFile(change, "tasks.md"), (text) =>
      text.replace(/ Сценарии: .*$/gm, ""),
    );
  },
);

/** Вставляет строку так, чтобы она получила нужный номер. */
const insertAt = (text: string, line: number, added: string) =>
  text
    .split("\n")
    .toSpliced(line - 1, 0, added)
    .join("\n");

Given(
  "в {document} на строке {int} отмеченная задача называет сценарий {text}",
  ({ linkedProject }, path: string, line: number, name: string) => {
    const task = `${marked}1.0 Повесить колокольчик. Сценарии: «${name}».`;
    linkedProject.edit(path, (text) => insertAt(text, line, task));
  },
);

Given(
  "в {document} на строке {int} неотмеченная задача называет сценарий {text}",
  ({ linkedProject }, path: string, line: number, name: string) => {
    const task = `${unmarked}1.0 Повесить колокольчик. Сценарии: «${name}».`;
    linkedProject.edit(path, (text) => insertAt(text, line, task));
  },
);

Given(
  "в {document} задача до слова «Сценарии:» цитирует {text}",
  ({ linkedProject }, path: string, quote: string) => {
    linkedProject.edit(path, (text) =>
      text.replace(" Сценарии:", ` Показать надпись «${quote}». Сценарии:`),
    );
  },
);

Then(
  "ошибка указывает на {document}, строку {int}",
  ({ linkedProject }, file: string, line: number) => {
    expect(linkedProject.lastRun().problems).toMatchObject([{ file, line }]);
  },
);

Then("ошибка указывает на строки обоих сценариев", ({ linkedProject }) => {
  const [problem] = linkedProject.lastRun().problems;
  const lines = linkedProject.files.get(problem?.file ?? "")?.split("\n") ?? [];
  const named = lines.flatMap((text, index) =>
    text === "#### Scenario: Обычный запуск" ? index + 1 : [],
  );
  expect(named).toHaveLength(2);
  expect(problem?.message).toContain(named.join(" и "));
});

Then(
  "программа пишет, что в {value} ждут {int} сценариев",
  ({ linkedProject }, change: string, count: number) => {
    expect(linkedProject.lastRun().output).toContain(
      `Ждут своих задач в ${change}: ${count} сценариев`,
    );
  },
);
