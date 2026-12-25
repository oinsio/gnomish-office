import { isListItem, visibleText } from "./visible-text.ts";

export const exceptionsFile = "openspec/test-exceptions.md";
/** В этой переменной проверка перед коммитом называет через пробел возможности, выбранные по правке. */
export const capabilitiesVariable = "CAPABILITIES";

/** Например: `- [x] 1.1 Показать причину (FR1). Сценарии: «Гном просит помощи».` */
const taskLine = /^- \[([ x])\] (.*)$/;
/** Номер в начале задачи, например `1.1`. */
const taskNumber = /^\d+(?:\.\d+)*(?=\s)/;
/** После этого слова задача называет сценарии. Кавычки до него относятся к другому тексту. */
const scenariosWord = "Сценарии:";
/** Название сценария внутри задачи, например «Гном просит помощи». */
const quotedName = /«([^»]+)»/g;
/** Например: `- app/launch / Обычный запуск => src/app/launch/launch.server.test.ts` */
const exceptionLine = /^- (\S+ \/ .+) => (\S+\.\w+)$/;

export type Task = {
  line: number;
  number: string | undefined;
  isDone: boolean;
  scenarios: string[];
};

/** Запись списка исключений. Если её не понять, сценария и файла в ней нет. */
export type ExceptionEntry = { line: number; text: string; scenario?: string; testFile?: string };

const nameSeparator = " / ";
/** Так сценарий назван в списке исключений и в комментариях тестов. */
export const fullName = (capability: string, scenario: string) =>
  `${capability}${nameSeparator}${scenario}`;
/** Название сценария без пути возможности. */
export const shortName = (full: string) =>
  full.slice(full.indexOf(nameSeparator) + nameSeparator.length);

function namesIn(task: string): string[] {
  const start = task.indexOf(scenariosWord);
  if (start === -1) return [];
  const named = task.slice(start + scenariosWord.length);
  return [...named.matchAll(quotedName)].map(([, name = ""]) => name);
}

/** Задачи изменения и сценарии, которые они называют. */
export function readTasks(file: string): Task[] {
  return visibleText(file)
    .split("\n")
    .flatMap((text, index) => {
      const [, mark, task] = text.match(taskLine) ?? [];
      if (task === undefined) return [];
      const number = task.match(taskNumber)?.[0];
      return { line: index + 1, number, isDone: mark === "x", scenarios: namesIn(task) };
    });
}

// Requirement: tooling/requirement-links / Изменение в работе
/**
 * Какие сценарии изменения ещё ждут своей задачи. У законченного изменения таких нет, а без файла
 * с задачами ждут все.
 */
export function chooseWaiting(scenarios: string[], tasks: string | undefined): string[] {
  if (tasks === undefined) return scenarios;
  const all = readTasks(tasks);
  if (all.every(({ isDone }) => isDone)) return [];
  return scenarios.filter((scenario) => {
    const named = all.filter((task) => task.scenarios.includes(scenario));
    return named.length === 0 || named.some(({ isDone }) => !isDone);
  });
}

/** Сценарии одной задачи. Если выполнять нечего, это ошибка, иначе пустой запуск выглядел бы успехом. */
export function scenariosOfTask(tasks: string, number: string): string[] {
  const chosen = readTasks(tasks).filter((task) => task.number === number);
  if (chosen.length === 0) throw new Error(`В tasks.md нет задачи ${number}`);
  const scenarios = chosen.flatMap((task) => task.scenarios);
  if (scenarios.length === 0) throw new Error(`Задача ${number} не называет ни одного сценария`);
  return scenarios;
}

/**
 * Сценарии, которые Cucumber выполнить не может. Их проверяют обычные тесты. Непонятную запись
 * находит `npm run check:links`.
 */
export function readExceptions(file: string): ExceptionEntry[] {
  return visibleText(file)
    .split("\n")
    .flatMap((text, index) => {
      if (!isListItem(text)) return [];
      const [, scenario, testFile] = text.match(exceptionLine) ?? [];
      const entry = { line: index + 1, text };
      return scenario && testFile ? { ...entry, scenario, testFile } : entry;
    });
}
