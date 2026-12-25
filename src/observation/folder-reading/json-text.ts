/** Содержимое текста в формате JSON или `undefined`, если это не JSON. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
