import { expect } from "@playwright/test";
import { changeFile, type LinkedProject, readySpec } from "../linked-project.ts";
import { Given, Then } from "../scenario-test.ts";

const exceptionsList = "openspec/test-exceptions.md";
const launchSpec = readySpec("app/launch");
/** Файл, который называют записи исключений в этих сценариях. */
const exceptionTests = "tests/package/launch.test.ts";
const otherTest = 'test("Команда собрана", () => {});\n';

/** В какой возможности образца лежит сценарий. */
function capabilityOf(project: LinkedProject, scenario: string) {
  const bell = project.files.get(changeFile("add-bell", "specs/app/bell/spec.md"));
  const capability = bell?.includes(`Scenario: ${scenario}\n`) ? "app/bell" : "app/launch";
  if (capability === "app/launch") {
    expect(project.files.get(launchSpec)).toContain(`Scenario: ${scenario}\n`);
  }
  return capability;
}

const commentFor = (project: LinkedProject, scenario: string) =>
  `// Scenario: ${capabilityOf(project, scenario)} / ${scenario}\n`;

function addToTests(project: LinkedProject, code: string) {
  project.files.set(exceptionTests, `${project.files.get(exceptionTests) ?? otherTest}\n${code}`);
}

function addException(project: LinkedProject, entry: string) {
  if (!project.files.has(exceptionTests)) project.files.set(exceptionTests, otherTest);
  project.edit(exceptionsList, (text) => `${text}${entry}\n`);
}

export function addTestedException(project: LinkedProject, scenario: string) {
  const name = `${capabilityOf(project, scenario)} / ${scenario}`;
  addException(project, `- ${name} => ${exceptionTests}`);
  addToTests(project, `${commentFor(project, scenario)}test("${scenario}", () => {});\n`);
}

const recordException = (project: LinkedProject, scenario: string) =>
  addException(project, `- ${capabilityOf(project, scenario)} / ${scenario} => ${exceptionTests}`);

Given("сценарий {text} записан в исключения", ({ linkedProject }, scenario: string) => {
  recordException(linkedProject, scenario);
});

Given(
  "сценарий {text} изменения {value} записан в исключения",
  ({ linkedProject }, scenario: string, change: string) => {
    expect(linkedProject.files.get(changeFile(change, "specs/app/bell/spec.md"))).toContain(
      scenario,
    );
    recordException(linkedProject, scenario);
  },
);

Given("сценария {text} нет в исключениях", ({ linkedProject }, scenario: string) => {
  expect(linkedProject.files.get(launchSpec)).toContain(`Scenario: ${scenario}\n`);
  expect(linkedProject.files.get(exceptionsList)).not.toContain(scenario);
});

Given("тест называет сценарий {text}", ({ linkedProject }, scenario: string) => {
  const comment = commentFor(linkedProject, scenario);
  addToTests(linkedProject, `${comment}test("${scenario}", () => {});\n`);
});

Given(
  "один тест называет сценарии {text} и {text}",
  ({ linkedProject }, first: string, second: string) => {
    const comments = commentFor(linkedProject, first) + commentFor(linkedProject, second);
    addToTests(linkedProject, `${comments}test("${first}", () => {});\n`);
  },
);

Given("ни один тест не называет сценарий {text}", ({ linkedProject }, scenario: string) => {
  const tests = [...linkedProject.files].filter(([path]) => path.endsWith(".test.ts"));
  expect(tests.map(([, text]) => text).join("\n")).not.toContain(scenario);
});

Given(
  "сценарий {text} называет только тест с пометкой {value}",
  ({ linkedProject }, scenario: string, mark: string) => {
    const comment = commentFor(linkedProject, scenario);
    addToTests(linkedProject, `${comment}test.${mark}("${scenario}", () => {});\n`);
  },
);

Given("файла с тестом из этой записи нет", ({ linkedProject }) => {
  expect(linkedProject.files.get(exceptionsList)).toContain(`=> ${exceptionTests}\n`);
  linkedProject.files.delete(exceptionTests);
});

Given("файла {value} нет", ({ linkedProject }, path: string) => {
  expect(linkedProject.files.delete(path)).toBe(true);
});

Given("в списке исключений назван сценарий, которого нет", ({ linkedProject }) => {
  addException(linkedProject, `- app/launch / Простой запуск => ${exceptionTests}`);
});

Given("в списке исключений не назван файл с тестом", ({ linkedProject }) => {
  addException(linkedProject, "- app/launch / Обычный запуск");
});

Given("в списке исключений назван файл, которого нет", ({ linkedProject }) => {
  addException(linkedProject, "- app/launch / Обычный запуск => tests/package/no-such.test.ts");
});

Then("ошибка указывает на строку этой записи", ({ linkedProject }) => {
  const lines = linkedProject.files.get(exceptionsList)?.split("\n") ?? [];
  const line = lines.findIndex((text) => text.startsWith("- ")) + 1;
  expect(linkedProject.lastRun().problems).toMatchObject([{ file: exceptionsList, line }]);
});

const addComment = (project: LinkedProject, path: string, line: number, comment: string) => {
  const before = "\n".repeat(line - 1);
  project.files.set(path, `${before}${comment}\ntest("Запуск", () => {});\n`);
};

Given(
  "в {value} на строке {int} стоит {value}",
  ({ linkedProject }, path: string, line: number, comment: string) => {
    addComment(linkedProject, path, line, comment);
  },
);

Given("сценария {text} в {value} нет", ({ linkedProject }, name: string, capability: string) => {
  expect(linkedProject.files.get(readySpec(capability))).not.toContain(`Scenario: ${name}\n`);
});

Given("требования {text} в {value} нет", ({ linkedProject }, name: string, capability: string) => {
  expect(linkedProject.files.get(readySpec(capability))).not.toContain(`Requirement: ${name}\n`);
});

Given(
  "изменение {value} переименовывает требование {text} в {text}",
  ({ linkedProject }, change: string, from: string, to: string) => {
    expect(linkedProject.files.get(launchSpec)).toContain(`### Requirement: ${from}\n`);
    linkedProject.files.set(
      changeFile(change, "specs/app/launch/spec.md"),
      `# Запуск

## RENAMED Requirements

- FROM: \`### Requirement: ${from}\`
- TO: \`### Requirement: ${to}\`
`,
    );
  },
);

Given("комментарий в коде называет требование {text}", ({ linkedProject }, name: string) => {
  addComment(linkedProject, "src/launch.ts", 1, `// Requirement: app/launch / ${name}`);
});

Given(
  "комментарий со сценарием {text} стоит над обычной функцией",
  ({ linkedProject }, scenario: string) => {
    const comment = commentFor(linkedProject, scenario);
    linkedProject.files.set("src/launch.ts", `${comment}export function launch() {}\n`);
  },
);

Then(
  "ошибка указывает на {value}, строку {int}",
  ({ linkedProject }, file: string, line: number) => {
    expect(linkedProject.lastRun().problems).toMatchObject([{ file, line }]);
  },
);

Then("ошибка показывает верный вид комментария", ({ linkedProject }) => {
  const [problem] = linkedProject.lastRun().problems;
  expect(problem?.advice).toContain("`// Scenario: ");
});
