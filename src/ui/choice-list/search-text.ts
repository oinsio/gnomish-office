/** Текст, в котором не важны размер букв, знаки над буквами и пробелы по краям. */
export function toSearchText(text: string): string {
  return text
    .trim()
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase();
}
