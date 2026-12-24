/** Например: `- [x] 1.1 Показать причину (FR1). Сценарии: «Гном просит помощи».` */
const taskLine = /^- \[([ x])\] (.*)$/gm;
/** Название сценария внутри задачи, например «Гном просит помощи». */
const quotedName = /«([^»]+)»/g;
/** Например: `- app/launch / Обычный запуск => src/app/launch/launch.server.test.ts` */
const exceptionLine = /^- (\S+ \/ .+) => \S.*$/;

/** Какие сценарии изменения ещё ждут своей задачи. У законченного изменения таких нет. */
export function chooseWaiting(scenarios: string[], tasks: string): string[] {
  const all = [...tasks.matchAll(taskLine)].map(([, mark, text = ""]) => ({
    isDone: mark === "x",
    names: [...text.matchAll(quotedName)].map(([, name]) => name),
  }));
  if (all.every(({ isDone }) => isDone)) return [];
  return scenarios.filter((scenario) => {
    const named = all.filter(({ names }) => names.includes(scenario));
    return named.length === 0 || named.some(({ isDone }) => !isDone);
  });
}

/** Сценарии, которые Cucumber выполнить не может. Их проверяют обычные тесты. */
export function readExceptions(file: string): string[] {
  return file
    .split("\n")
    .filter((line) => line.startsWith("- "))
    .map((line) => {
      const scenario = line.match(exceptionLine)?.[1];
      if (!scenario) throw new Error(`test-exceptions.md: не понимаю «${line}»`);
      return scenario;
    });
}
