import { type Document, isAlias, isMap, isScalar, isSeq, type Pair } from "yaml";
import type { LawSetting } from "../../workshop/pipeline.ts";
import { openYaml } from "./yaml-text.ts";

/** Записи файла по одной, вложенные названы через точку: `settings.maxTurns`. */
function createSettingsReader(text: string) {
  const { document, commentAbove } = openYaml(text);

  function readBlock(node: unknown, prefix = ""): LawSetting[] {
    const block = follow(node, document);
    return isMap(block) ? block.items.flatMap((entry) => readEntry(entry, prefix)) : [];
  }

  function readEntry({ key, value }: Pair, prefix: string): LawSetting[] {
    const name = `${prefix}${String(key)}`;
    const inside = follow(value, document);
    if (isMap(inside) && inside.items.length > 0) return readBlock(inside, `${name}.`);
    const start = isScalar(key) ? key.range?.[0] : undefined;
    const comment = start === undefined ? null : commentAbove(start);
    return [{ name, values: readParts(inside, document), comment }];
  }

  return { root: document.contents, readBlock };
}

/** То, на что указывает ссылка YAML `*name`. Остальное отдаёт как есть. */
const follow = (node: unknown, document: Document) =>
  isAlias(node) ? node.resolve(document) : node;

function readParts(value: unknown, document: Document): string[] {
  if (isSeq(value)) return value.items.map((item) => writeLine(item, document, [value]));
  const line = writeLine(value, document, []);
  return line === "" ? [] : [line];
}

/** Значение одной строкой. Скобки стоят только у вложенного: `kind: internal, ids: [a, b]`. */
function writeLine(node: unknown, document: Document, around: unknown[]): string {
  const value = follow(node, document);
  // Запись может ссылаться сама на себя, и развернуть её нельзя.
  if (around.includes(value)) return String(node);
  const writeInside = (part: unknown) => {
    const line = writeLine(part, document, [...around, value]);
    const inside = follow(part, document);
    if (isMap(inside)) return `{${line}}`;
    return isSeq(inside) ? `[${line}]` : line;
  };
  if (isMap(value)) {
    return value.items.map(({ key, value: part }) => `${key}: ${writeInside(part)}`).join(", ");
  }
  if (isSeq(value)) return value.items.map(writeInside).join(", ");
  if (!isScalar(value) || value.value === null) return "";
  // Число показываем так, как его записал автор: `1.10`, а не `1.1`.
  return typeof value.value === "string" ? value.value : (value.source ?? String(value.value));
}

// Requirement: observation/pipeline-reading / Настройки закона
// Requirement: observation/pipeline-reading / Комментарий настройки
/** Все записи файла по порядку. */
export function readLawSettings(text: string): LawSetting[] {
  const { root, readBlock } = createSettingsReader(text);
  return readBlock(root);
}

/** Записи каждого пункта списка, который лежит в файле под этим названием. */
export function readItemSettings(text: string, listName: string): LawSetting[][] {
  const { root, readBlock } = createSettingsReader(text);
  const list = isMap(root) ? root.get(listName) : undefined;
  return isSeq(list) ? list.items.map((item) => readBlock(item)) : [];
}
