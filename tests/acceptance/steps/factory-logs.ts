import { expect } from "@playwright/test";
import { type CheckedWork, Given, Then, When, type WorkAtStage } from "../scenario-test.ts";

/** Без слов о попытке речь идёт о попытке 0. */
const firstAttempt = (work: WorkAtStage, attempt = 0) => ({ ...work, attempt });

Given(
  "в текстовом журнале фабрики {value} записано, что проверка {checkedWork} началась",
  ({ factoryLogs }, name: string, { check, ...work }: CheckedWork) =>
    factoryLogs.startCheck(name, firstAttempt(work), check),
);

Given(
  "в текстовом журнале фабрики {value} записано, что проверка {checkedWork} началась в попытке {value}",
  ({ factoryLogs }, name: string, { check, ...work }: CheckedWork, attempt: string) =>
    factoryLogs.startCheck(name, firstAttempt(work, Number(attempt)), check),
);

Given(
  "в текстовом журнале фабрики {value} записано, что проверка {checkedWork} закончилась словом {value}",
  ({ factoryLogs }, name: string, { check, ...work }: CheckedWork, word: string) =>
    factoryLogs.finishCheck(name, firstAttempt(work), { name: check, word }),
);

Given(
  "в текстовом журнале фабрики {value} записано, что проверка {checkedWork} закончилась словом {value}, и она только советует",
  ({ factoryLogs }, name: string, { check, ...work }: CheckedWork, word: string) =>
    factoryLogs.finishCheck(name, firstAttempt(work), { name: check, word, isAdvisory: true }),
);

Given(
  "в текстовом журнале фабрики {value} записано, что гном закончил круг работы над задачей {workAtStage} вопросом {text}",
  ({ factoryLogs }, name: string, work: WorkAtStage, question: string) =>
    factoryLogs.ask(name, firstAttempt(work), question),
);

Given(
  "в текстовом журнале фабрики {value} записано, что арбитра спросили о задаче {workAtStage} с итогом {value}",
  ({ factoryLogs }, name: string, work: WorkAtStage, verdict: string) =>
    factoryLogs.consult(name, firstAttempt(work), verdict),
);

Given(
  // Попытка в этой фразе стоит там же, где в других стоит название проверки.
  "в текстовом журнале фабрики {value} записано, что гном начал попытку {checkedWork}",
  ({ factoryLogs }, name: string, { check: attempt, ...work }: CheckedWork) =>
    factoryLogs.startAttempt(name, firstAttempt(work, Number(attempt))),
);

Given(
  "в текстовом журнале фабрики {value} есть строка {text}",
  ({ factoryLogs }, name: string, line: string) => factoryLogs.append(name, `${line}\n`),
);

Given(
  "в текстовом журнале фабрики {value} есть {int} строк о другой задаче",
  ({ factoryLogs }, name: string, count: number) => {
    const other = { taskId: "github:anna/bakery#7", stage: "implement", attempt: 0 };
    for (let line = 0; line < count; line += 1) factoryLogs.startAttempt(name, other);
  },
);

Given("у фабрики {value} нет текстового журнала", ({ factoryLogs }, name: string) =>
  factoryLogs.remove(name),
);

Given("текстовый журнал фабрики {value} нельзя прочитать", ({ factoryLogs }, name: string) =>
  factoryLogs.close(name),
);

Given(
  "фабрика {value} пишет время в текстовом журнале со сдвигом {value} от всемирного",
  ({ factoryLogs }, name: string, shift: string) => {
    factoryLogs.writeWithShift(name, shift);
  },
);

When(
  "фабрика {value} дописывает в текстовый журнал, что проверка {checkedWork} началась",
  ({ factoryLogs }, name: string, { check, ...work }: CheckedWork) =>
    factoryLogs.startCheck(name, firstAttempt(work), check),
);

When(
  "фабрика {value} начинает текстовый журнал заново строкой о начале проверки {checkedWork}",
  ({ factoryLogs }, name: string, { check, ...work }: CheckedWork) => {
    expect(factoryLogs.isWritten(name)).toBe(true);
    factoryLogs.startAnew(name, factoryLogs.startLine(name, firstAttempt(work), check));
  },
);

When(
  "фабрика {value} дописывает в текстовый журнал половину строки о начале проверки {value} задачи {value}",
  ({ factoryLogs }, name: string, check: string, taskId: string) => {
    const line = factoryLogs.startLine(name, { taskId, stage: "implement", attempt: 0 }, check);
    factoryLogs.append(name, line.slice(0, line.length / 2));
  },
);

Then("страница не получила от приложения текст {text}", async ({ receivedMessages }, text) => {
  const all = (await receivedMessages.all()).join("\n");
  // Сообщения дошли, и в них есть сведения о задачах, значит, искать есть где.
  expect(all).toContain("tasksInProgress");
  expect(all).not.toContain(text);
});
