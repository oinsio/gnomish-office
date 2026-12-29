import { type Document, isMap, isSeq, LineCounter, parseDocument, visit } from "yaml";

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

/** Строка комментария: `  # Все тесты проходят`. Отступ после первого пробела поставил автор. */
const commentLine = /^\s*#+ ?(.*)$/;

const listMark = "-";

/** Файл YAML вместе с тем, как он записан. */
export function openYaml(text: string) {
  const lineCounter = new LineCounter();
  const document = parseDocument(text, { lineCounter, logLevel: "silent" });
  const lines = text.split("\n");
  /** Номер строки, считая с нуля. */
  const lineAt = (offset: number) => lineCounter.linePos(offset).line - 1;
  const inText = findTextLines(document, lineAt);

  /** Соседние строки комментария, последняя из которых стоит под номером `last`. */
  function readCommentEndingAt(last: number): string | null {
    const comment: string[] = [];
    for (let line = last; line >= 0 && !inText.has(line); line--) {
      const words = commentLine.exec(lines[line] ?? "")?.[1];
      if (words === undefined) break;
      comment.unshift(words.trimEnd());
    }
    return comment.join("\n").trim() || null;
  }

  /** Комментарий прямо над записью. Если она не первая в строке, комментарий говорит не о ней. */
  function commentAbove(offset: number): string | null {
    const line = lineAt(offset);
    const before = text.slice(lineCounter.lineStarts[line], offset);
    return before.trim() === "" ? readCommentEndingAt(line - 1) : null;
  }

  return { document, lines, lineAt, readCommentEndingAt, commentAbove };
}

/** Строки внутри многострочных значений. Решётка в них стоит в тексте, а не начинает комментарий. */
function findTextLines(document: Document, lineAt: (offset: number) => number): Set<number> {
  const found = new Set<number>();
  visit(document, {
    Scalar(_key, { range }) {
      if (!range) return;
      const [start, end] = range;
      for (let line = lineAt(start) + 1; line <= lineAt(end - 1); line++) found.add(line);
    },
  });
  return found;
}

/**
 * Комментарии прямо над пунктами списка, который лежит в файле под ключом `key`. Читаем их из самого
 * текста: библиотека отдаёт комментарий над первым пунктом как комментарий всего списка.
 */
export function readCommentsAbove(text: string, key: string): (string | null)[] {
  const { document, lines, lineAt, readCommentEndingAt } = openYaml(text);
  const { contents } = document;
  const list = isMap(contents) ? contents.get(key) : undefined;
  if (!isSeq<{ range?: [number, number, number] | null }>(list)) return [];
  const hasMark = (line: number) => lines[line]?.trim().startsWith(listMark);
  return list.items.map((item) => {
    const itemLine = lineAt(item.range?.[0] ?? 0);
    // Черта может стоять строкой выше самого пункта. В списке вида `[а, б]` её нет вовсе.
    const markLine = [itemLine, itemLine - 1].find(hasMark);
    return markLine === undefined ? null : readCommentEndingAt(markLine - 1);
  });
}
