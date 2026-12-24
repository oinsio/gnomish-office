/** Законченный блок кода или комментарий HTML. Незаконченный остаётся видимым, чтобы не спрятать остаток. */
const hiddenPart = /^ *(```|~~~)[^\n]*\n[\s\S]*?^ *\1[^\n]*$|<!--[\s\S]*?-->/gm;

/** Текст документа без примеров и комментариев. Номера строк остаются прежними. */
export const visibleText = (text: string): string =>
  text.replace(hiddenPart, (part) => part.replace(/[^\n]/g, ""));

/** Пункт списка любого вида, например `- текст` или `1. текст`. */
export const isListItem = (line: string): boolean => /^\s*(?:[-*+]|\d+[.)])\s/.test(line);
