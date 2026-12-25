import { isMap, isSeq, LineCounter, parseDocument } from "yaml";

/** Содержимое файла YAML, у пустого файла `null`. Если файл записан с ошибкой, возвращает `undefined`. */
export function parseYaml(text: string): unknown {
  const document = parseDocument(text, { logLevel: "silent" });
  if (document.errors.length > 0) return undefined;
  try {
    return document.toJS();
  } catch {
    // Так кончается ссылка на то, чего в файле нет, и файл, который разворачивается без предела.
    return undefined;
  }
}

/** Строка комментария: `  # Все тесты проходят`. */
const commentLine = /^\s*#+(.*)$/;

const listMark = "-";

/**
 * Комментарии прямо над пунктами списка, который лежит в файле под ключом `key`. Читаем их из самого
 * текста: библиотека отдаёт комментарий над первым пунктом как комментарий всего списка.
 */
export function readCommentsAbove(text: string, key: string): (string | null)[] {
  const lineCounter = new LineCounter();
  const { contents } = parseDocument(text, { lineCounter, logLevel: "silent" });
  const list = isMap(contents) ? contents.get(key) : undefined;
  if (!isSeq<{ range?: [number, number, number] | null }>(list)) return [];
  const lines = text.split("\n");
  const hasMark = (line: number) => lines[line]?.trim().startsWith(listMark);
  return list.items.map((item) => {
    const itemLine = lineCounter.linePos(item.range?.[0] ?? 0).line - 1;
    // Черта может стоять строкой выше самого пункта. В списке вида `[а, б]` её нет вовсе.
    const markLine = [itemLine, itemLine - 1].find(hasMark);
    return markLine === undefined ? null : readCommentEndingAt(lines, markLine - 1);
  });
}

/** Соседние строки комментария, последняя из которых стоит под номером `last`. */
function readCommentEndingAt(lines: readonly string[], last: number): string | null {
  const comment: string[] = [];
  for (let line = last; line >= 0; line--) {
    const words = commentLine.exec(lines[line] ?? "")?.[1];
    if (words === undefined) break;
    comment.unshift(words.trim());
  }
  return comment.length > 0 ? comment.join(" ") : null;
}
