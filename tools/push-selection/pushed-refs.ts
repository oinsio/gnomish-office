/** Коммит, который отправляют в одну из веток общего хранилища. */
export type PushedRef = {
  commit: string;
  /** Коммит, который лежит в этой ветке сейчас. У новой ветки его нет. */
  previous: string | undefined;
};

/**
 * Строка, которую Git передаёт программе перед отправкой.
 * Например: `refs/heads/change 1a2b refs/heads/change 3c4d`.
 */
const pushedRecord = /^.+ (?<commit>[0-9a-f]+) \S+ (?<previous>[0-9a-f]+)$/;
/** Вместо коммита, которого нет, Git пишет одни нули. */
const noCommit = /^0+$/;

/** Читает, что отправляет Git. Удаление ветки пропускает, потому что проверять в нём нечего. */
export function readPushed(input: string): PushedRef[] {
  return input
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      const { commit, previous } = line.match(pushedRecord)?.groups ?? {};
      if (!commit || !previous) throw new Error(`Не понимаю, что отправляет Git: ${line}`);
      if (noCommit.test(commit)) return [];
      return { commit, previous: noCommit.test(previous) ? undefined : previous };
    });
}
