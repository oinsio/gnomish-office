import { expect } from "@playwright/test";
import { Then, When } from "../scenario-test.ts";
import type { NamedAttempt, NamedDecision } from "../task-document-values.ts";
import type { TaskDocumentsFacts } from "../task-documents-facts.ts";

When(
  "приложение читает документы задачи {value} фабрики {value}",
  async ({ computer, projectPipelines, taskDocuments }, taskId: string, project: string) => {
    const clone = computer.real(projectPipelines.cloneOf(project));
    // Хранилище в клоне есть всегда. Без него Git не запустился бы, и проверять было бы нечего.
    projectPipelines.open(projectPipelines.cloneOf(project));
    await taskDocuments.open(taskId, project);
    // Молчащего Git сценарий ждёт сам.
    if (!computer.git.isSilentIn(clone))
      await taskDocuments.waitUntilRead(taskDocuments.lastTask());
  },
);

Then(
  "приложение знает название задачи {value} {text}",
  async ({ taskDocuments }, taskNumber: string, title: string) => {
    expect((await taskDocuments.recordOf(taskNumber)).title).toBe(title);
  },
);

Then(
  "приложение знает описание задачи {value} {text}",
  async ({ taskDocuments }, taskNumber: string, body: string) => {
    expect((await taskDocuments.recordOf(taskNumber)).body).toBe(body);
  },
);

Then("описание задачи {value} пустое", async ({ taskDocuments }, taskNumber: string) => {
  expect((await taskDocuments.recordOf(taskNumber)).body).toBe("");
});

Then(
  "приложение знает решение задачи {value} {decision}",
  async ({ taskDocuments }, taskNumber: string, decision: NamedDecision) => {
    const { decisions } = await taskDocuments.recordOf(taskNumber);
    expect(decisions).toEqual([expect.objectContaining(decision)]);
  },
);

Then("решений у задачи {value} нет", async ({ taskDocuments }, taskNumber: string) => {
  expect((await taskDocuments.recordOf(taskNumber)).decisions).toEqual([]);
});

Then(
  "приложение знает об остановке задачи {value} вид {value}",
  async ({ taskDocuments }, taskNumber: string, kind: string) => {
    expect((await taskDocuments.reportOf(taskNumber)).kind).toBe(kind);
  },
);

Then(
  "приложение знает об итоге задачи {value} вид {value}",
  async ({ taskDocuments }, taskNumber: string, kind: string) => {
    expect((await taskDocuments.reportOf(taskNumber)).kind).toBe(kind);
  },
);

Then(
  "приложение знает об итоге задачи {value} подробность {text}",
  async ({ taskDocuments }, taskNumber: string, value: string) => {
    expect(Object.values(await taskDocuments.reportOf(taskNumber)).map(String)).toContain(value);
  },
);

Then(
  "приложение знает вопрос задачи {value} {text}",
  async ({ taskDocuments }, taskNumber: string, question: string) => {
    expect(await taskDocuments.reportOf(taskNumber)).toMatchObject({ question });
  },
);

Then(
  "приложение знает варианты ответа задачи {value} {texts}",
  async ({ taskDocuments }, taskNumber: string, options: string[]) => {
    expect(await taskDocuments.reportOf(taskNumber)).toMatchObject({ options });
  },
);

Then("итога у задачи {value} нет", async ({ taskDocuments }, taskNumber: string) => {
  expect((await taskDocuments.recordOf(taskNumber)).outcome).toBeNull();
});

Then(
  "приложение знает у задачи {value} {attempt}",
  async ({ taskDocuments }, taskNumber: string, { stage, round, result }: NamedAttempt) => {
    const { list } = await taskDocuments.attemptsOf(taskNumber);
    const known = list.map((attempt) => [attempt.stage, attempt.attempt, attempt.result]);
    expect(known).toContainEqual([stage, round, result]);
  },
);

Then("попыток у задачи {value} нет", async ({ taskDocuments }, taskNumber: string) => {
  const { attempts } = await taskDocuments.documentsOf(taskNumber);
  expect(attempts.state === "known" ? attempts.list : []).toEqual([]);
});

Then("названия задачи {value} нет", async ({ taskDocuments }, taskNumber: string) => {
  expect((await taskDocuments.documentsOf(taskNumber)).task).not.toHaveProperty("record");
});

/** Проверки единственной попытки задачи, о которой говорил предыдущий шаг. */
Then("в ней первая проверка прошла", async ({ taskDocuments }) => {
  const { list } = await taskDocuments.attemptsOf(taskDocuments.lastTask());
  expect(list[0]?.checks[0]).toMatchObject({ outcome: "passed", findings: [] });
});

Then(
  "в ней вторая проверка не прошла с замечанием {text}",
  async ({ taskDocuments }, text: string) => {
    const { list } = await taskDocuments.attemptsOf(taskDocuments.lastTask());
    expect(list[0]?.checks[1]).toMatchObject({ outcome: "failed", findings: [{ text }] });
  },
);

Then(
  "приложение говорит, что часть записей состояния задачи {value} прочитать не удалось",
  async ({ taskDocuments }, taskNumber: string) => {
    expect((await taskDocuments.attemptsOf(taskNumber)).isPartial).toBe(true);
  },
);

const origins = [
  ["своей ветки клона", "own"],
  ["копии ветки с сервера", "serverCopy"],
] as const;
for (const [words, origin] of origins) {
  Then(
    `приложение говорит, что документы задачи {value} взяты из ${words}`,
    async ({ taskDocuments }, taskNumber: string) => {
      expect((await taskDocuments.documentsOf(taskNumber)).origin).toBe(origin);
    },
  );
}

Then(
  "приложение говорит, что последняя запись в ветке задачи {value} сделана {value}",
  async ({ taskDocuments }, taskNumber: string, moment: string) => {
    expect((await taskDocuments.documentsOf(taskNumber)).committedAt).toBe(moment);
  },
);

Then("документы задачи {value} неизвестны", async ({ taskDocuments }, taskNumber: string) => {
  expect(await taskDocuments.troubleOf(taskNumber)).toBeDefined();
});

Then("документы этой задачи неизвестны", async ({ taskDocuments }) => {
  expect(await taskDocuments.troubleOf(taskDocuments.lastTask())).toBeDefined();
});

/** Причины, по которым неизвестны оба документа. */
const troubles = [
  ["ветки задачи {value} нет в клоне", { reason: "branchMissing" }],
  ["в ветке задачи {value} нет документов", { reason: "noDocuments" }],
] as const;
for (const [words, trouble] of troubles) {
  Then(`приложение говорит, что ${words}`, async ({ taskDocuments }, taskNumber: string) => {
    expect(await taskDocuments.troubleOf(taskNumber)).toEqual(trouble);
  });
}

Then(
  "приложение говорит, что клон фабрики {value} не выбран",
  async ({ taskDocuments }, _name: string) => {
    expect(await taskDocuments.troubleOf(taskDocuments.lastTask())).toEqual({
      reason: "cloneNotChosen",
    });
  },
);

Then(
  "приложение говорит, что Git в клоне фабрики {value} не ответил за 30 секунд",
  async ({ taskDocuments }, _name: string) => {
    expect(await taskDocuments.troubleOf(taskDocuments.lastTask())).toEqual({
      reason: "gitSilent",
    });
  },
);

Then("приложение называет сообщение Git {value}", async ({ taskDocuments }, message: string) => {
  expect(await taskDocuments.troubleOf(taskDocuments.lastTask())).toEqual({
    reason: "gitFailed",
    message,
  });
});

/** Почему неизвестен документ, который назвал сценарий. */
const troubleIn = async (
  taskDocuments: TaskDocumentsFacts,
  taskNumber: string,
  document: string,
) => {
  const documents = await taskDocuments.documentsOf(taskNumber);
  const about = document === "task.json" ? documents.task : documents.attempts;
  return about.state === "unknown" ? about.trouble : undefined;
};

Then(
  "приложение говорит, что документ {value} задачи {value} записан с ошибкой",
  async ({ taskDocuments }, document: string, taskNumber: string) => {
    expect(await troubleIn(taskDocuments, taskNumber, document)).toEqual({
      reason: "brokenDocument",
      document,
    });
  },
);

Then(
  "приложение говорит, что документ {value} задачи {value} записан в незнакомом формате {value}",
  async ({ taskDocuments }, document: string, taskNumber: string, version: string) => {
    expect(await troubleIn(taskDocuments, taskNumber, document)).toEqual({
      reason: "unfamiliarFormat",
      document,
      version,
    });
  },
);
