/** Строка раздела. Одинаковые строки различает место. */
export type TextLine = { id: string; text: string };

export const listLines = (texts: readonly string[]): TextLine[] =>
  texts.map((text, place) => ({ id: String(place), text }));

/** Сведения, которые фабрика могла не записать. */
export const onlyWritten = (texts: readonly (string | null | undefined)[]): string[] =>
  texts.filter((text) => text !== null && text !== undefined && text.trim() !== "") as string[];
