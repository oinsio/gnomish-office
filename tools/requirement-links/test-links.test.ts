import { expect, test } from "vitest";
import {
  all,
  append,
  bellSpec,
  exceptions,
  launchSpec,
  problemsAfter,
  replace,
  tasks,
} from "../../tests/fixtures/link-problems.ts";
import type { ProjectFiles } from "../../tests/fixtures/linked-project.ts";

const testFile = "tests/launch.test.ts";
const usualLaunch = "app/launch / Обычный запуск";
const bell = "app/bell / Гном звонит в колокольчик";

const put = (path: string, text: string) => (files: ProjectFiles) => files.set(path, text);
const comment = (kind: string, name: string) => `// ${kind}: ${name}\n`;
const scenario = (name: string) => comment("Scenario", name);
const record = (name: string, file = testFile) => append(exceptions, `- ${name} => ${file}\n`);
const markTask = (name: string) => replace(tasks, `- [ ] ${name}`, `- [x] ${name}`);

const withoutTest = (name: string) => ({
  file: exceptions,
  line: 3,
  message: `Сценарий «${name}» записан в исключения, а в ${testFile} у него нет действующего теста.`,
});

// Scenario: tooling/requirement-links / У исключения есть действующий тест
test.each([
  ["test(", 'test("Запуск", () => {});'],
  ["it(", 'it("Запуск", () => {});'],
  ["test.each", 'test.each(["a"])("Запуск %s", () => {});'],
  ["it.each с типом", 'it.each<string>(["a"])("Запуск %s", () => {});'],
  ["комментарий с отступом внутри группы", '  test("Запуск", () => {});'],
])("У исключения есть действующий тест: %s", (_form, code) => {
  const change = all(record(usualLaunch), put(testFile, `${scenario(usualLaunch)}\n${code}\n`));
  expect(problemsAfter(change)).toEqual([]);
});

// Scenario: tooling/requirement-links / У исключения нет теста
test("У исключения нет теста: тест лежит в другом файле", () => {
  const change = all(
    record(usualLaunch),
    put(testFile, 'test("Другое", () => {});\n'),
    put("tests/other.test.ts", `${scenario(usualLaunch)}test("Запуск", () => {});\n`),
  );
  expect(problemsAfter(change)).toEqual([withoutTest("Обычный запуск")]);
});

// Scenario: tooling/requirement-links / У исключения нет теста
test("У исключения нет теста: в том же файле проверен другой сценарий", () => {
  const other = `${scenario("app/launch / Запуск с ключом")}test("Запуск", () => {});\n`;
  expect(problemsAfter(all(record(usualLaunch), put(testFile, other)))).toEqual([
    withoutTest("Обычный запуск"),
  ]);
});

// Scenario: tooling/requirement-links / Тест исключения отключён
test.each(["it.skip", "it.todo"])("Тест исключения отключён: %s", (call) => {
  const code = `${scenario(usualLaunch)}${call}("Запуск", () => {});\n`;
  expect(problemsAfter(all(record(usualLaunch), put(testFile, code)))).toEqual([
    withoutTest("Обычный запуск"),
  ]);
});

// Scenario: tooling/requirement-links / Тест исключения отключён
test("Тест исключения отключён, но второй тест действует", () => {
  const code = ["test.skip", "test"]
    .map((call) => `${scenario(usualLaunch)}${call}("Запуск", () => {});\n`)
    .join("");
  expect(problemsAfter(all(record(usualLaunch), put(testFile, code)))).toEqual([]);
});

const emptyTests = put(testFile, 'test("Другое", () => {});\n');
const untestedBell = all(record(bell), emptyTests);

// Scenario: tooling/requirement-links / Спецификацию написали раньше кода
test.each([
  [
    "из двух задач отмечена одна",
    all(
      markTask("1.1"),
      append(tasks, "- [ ] 1.3 Закончить. Сценарии: «Гном звонит в колокольчик».\n"),
    ),
  ],
  [
    "сценарий не назван, не отмечена последняя задача",
    all(replace(tasks, " Сценарии: «Гном звонит в колокольчик».", ""), markTask("1.1")),
  ],
  ["файла tasks.md нет", (files: ProjectFiles) => files.delete(tasks)],
])("Спецификацию написали раньше кода: %s", (_case, change) => {
  expect(problemsAfter(all(untestedBell, change))).toEqual([]);
});

// Scenario: tooling/requirement-links / Задача отмечена, а теста у исключения нет
test("Задача отмечена, а теста у исключения нет: сценарий не назван, отмечены все задачи", () => {
  const change = all(
    replace(tasks, " Сценарии: «Гном звонит в колокольчик».", ""),
    markTask("1.1"),
    markTask("1.2"),
  );
  expect(problemsAfter(all(untestedBell, change))).toEqual([
    withoutTest("Гном звонит в колокольчик"),
  ]);
});

// Scenario: tooling/requirement-links / Опечатка в названии сценария
test.each([
  ["другая заглавная буква", "гном звонит в колокольчик"],
  ["сценарий только в другой спецификации", "Обычный запуск"],
])("Опечатка в названии сценария: %s", (_case, name) => {
  const change = replace(tasks, "«Тихий звонок»", `«Тихий звонок», «${name}»`);
  expect(problemsAfter(change)).toEqual([
    {
      file: tasks,
      line: 6,
      message: `Задача называет сценарий «${name}», а в спецификациях add-bell его нет.`,
    },
  ]);
});

// Scenario: tooling/requirement-links / Сценарий переименовали
test.each([
  [
    "другая заглавная буква",
    "app/launch / обычный запуск",
    "Сценария «обычный запуск» нет в app/launch.",
  ],
  [
    "нет такой возможности",
    "app/start / Обычный запуск",
    "Сценария «Обычный запуск» нет в app/start.",
  ],
])("Сценарий переименовали: %s", (_case, name, message) => {
  const change = put(testFile, `${scenario(name)}test("Запуск", () => {});\n`);
  expect(problemsAfter(change)).toEqual([{ file: testFile, line: 1, message }]);
});

const notAboveTest = "Комментарий со сценарием «Обычный запуск» стоит не над тестом.";

// Scenario: tooling/requirement-links / Под комментарием нет теста
test.each([
  ["комментарий последний в файле", ""],
  ["под ним группа тестов", 'describe("Запуск", () => {});\n'],
  ["тест стоит в той же строке после другого кода", 'prepare(); test("Запуск", () => {});\n'],
  ["под ним функция с похожим именем", "testLaunch();\n"],
])("Под комментарием нет теста: %s", (_case, code) => {
  const change = put(testFile, `const a = 1;\n${scenario(usualLaunch)}${code}`);
  expect(problemsAfter(change)).toEqual([{ file: testFile, line: 2, message: notAboveTest }]);
});

// Scenario: tooling/requirement-links / Требования из комментария нет
test("Требования из комментария нет: файл .js в папке bin", () => {
  const change = put("bin/launch.js", comment("Requirement", "app/launch / Быстрый запуск"));
  expect(problemsAfter(change)).toEqual([
    { file: "bin/launch.js", line: 1, message: "Требования «Быстрый запуск» нет в app/launch." },
  ]);
});

test("Требования из комментария нет: сборка моделей", () => {
  const change = put(
    "models/build/packing.ts",
    comment("Requirement", "app/launch / Быстрый запуск"),
  );
  expect(problemsAfter(change)).toEqual([
    {
      file: "models/build/packing.ts",
      line: 1,
      message: "Требования «Быстрый запуск» нет в app/launch.",
    },
  ]);
});

const oldName = put("src/launch.ts", comment("Requirement", "app/launch / Запуск без браузера"));

// Scenario: tooling/requirement-links / Требование переименовывают
test("Требование переименовывают: после архивирования прежнее название стало ошибкой", () => {
  const change = all(oldName, replace(launchSpec, "t: Запуск без браузера", "t: Тихий запуск"));
  expect(problemsAfter(change)).toEqual([
    {
      file: "src/launch.ts",
      line: 1,
      message: "Требования «Запуск без браузера» нет в app/launch.",
    },
  ]);
});

// Scenario: tooling/requirement-links / Ошибка в исключении
test("Ошибка в исключении: вместо файла слова", () => {
  expect(problemsAfter(append(exceptions, `- ${usualLaunch} => снимок экрана\n`))).toEqual([
    {
      file: exceptions,
      line: 3,
      message: `Не понимаю запись «- ${usualLaunch} => снимок экрана».`,
    },
  ]);
});

// Scenario: tooling/requirement-links / Файла с тестом ещё нет
test("Файла с тестом ещё нет, а задача уже отмечена", () => {
  expect(problemsAfter(all(record(bell), markTask("1.1")))).toEqual([
    { file: exceptions, line: 3, message: `Файла ${testFile} нет среди кода и тестов.` },
  ]);
});

// Scenario: tooling/requirement-links / Комментарий записан с опечаткой
test.each([
  ["нет пробела", `//Scenario: ${usualLaunch}`],
  ["маленькая буква", `// scenario: ${usualLaunch}`],
  ["пробел перед двоеточием", `// Scenario : ${usualLaunch}`],
  ["требование без пути", "// Requirement: Запуск без браузера"],
])("Комментарий записан с опечаткой: %s", (_case, line) => {
  const change = put(testFile, `${line}\ntest("Запуск", () => {});\n`);
  expect(problemsAfter(change)).toEqual([
    { file: testFile, line: 1, message: `Не понимаю комментарий «${line}».` },
  ]);
});

test("Пример комментария внутри документа OpenSpec ссылкой не считается", () => {
  const example = scenario("app/launch / Простой запуск");
  expect(problemsAfter(append(launchSpec, `\n${example}`))).toEqual([]);
});

const unmarked = (capability: string, file: string) => ({
  file,
  line: 1,
  message: `У возможности ${capability} есть сценарии, а в коде нет ни одной пометки её требований.`,
});
const withoutMarks = (files: ProjectFiles) => {
  files.delete("src/bell.ts");
  files.delete("src/launch-app.ts");
};

test("У возможности есть готовые сценарии, а пометок в коде нет: отбор её не выберет", () => {
  expect(problemsAfter(withoutMarks)).toEqual([unmarked("app/launch", launchSpec)]);
});

test("Сценарии возможности перестали ждать своих задач: теперь ей нужна пометка", () => {
  expect(problemsAfter(all(withoutMarks, markTask("1.1")))).toEqual([
    unmarked("app/bell", bellSpec),
    unmarked("app/launch", launchSpec),
  ]);
});

test("Комментарий со сценарием пометкой требования не считается", () => {
  const code = put(testFile, `${scenario(usualLaunch)}test("Запуск", () => {});\n`);
  expect(problemsAfter(all(withoutMarks, code))).toEqual([unmarked("app/launch", launchSpec)]);
});
