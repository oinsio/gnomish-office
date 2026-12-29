/** Куда ведёт ссылка: на сайт в новой вкладке или к файлу в этом же окне. */
export type TextLink = { site: string; open?: undefined } | { site?: undefined; open: () => void };

/** Текст в разметке Markdown, который написал не автор приложения. */
export type FormattedText = {
  markdown: string;
  /** Чем станет ссылка с таким адресом. Если ничем, она остаётся обычным текстом. */
  findLink: (address: string) => TextLink | undefined;
  /** Чем станет код в строке. Путь к файлу становится ссылкой. */
  findFile: (code: string) => TextLink | undefined;
};

/** Например: https://example.com/guide */
const siteAddress = /^https?:\/\//i;
const currentFolder = /^(?:\.\/)+/;

/** Файлы, на которые текст может ссылаться, и переход к ним. */
export type TextFiles = { paths: readonly string[]; open: (path: string) => void };

/** Ссылка на файл, если по этому пути он есть. Знаки `./` в начале пути значения не имеют. */
export function findFileLink(written: string, { paths, open }: TextFiles): TextLink | undefined {
  const path = written.replace(currentFolder, "");
  return paths.includes(path) ? { open: () => open(path) } : undefined;
}

/** Адрес, в котором буквы не из латиницы записаны знаками, а не кодами. */
function readAddress(address: string): string {
  try {
    return decodeURI(address);
  } catch {
    // Знак процента здесь стоит сам по себе.
    return address;
  }
}

// Requirement: ui/formatted-text / Внешние ссылки
export const createFormattedText = (markdown: string, files: TextFiles): FormattedText => ({
  markdown,
  findLink: (address) =>
    siteAddress.test(address) ? { site: address } : findFileLink(readAddress(address), files),
  findFile: (code) => findFileLink(code, files),
});
