import { decodeAddress, withoutCurrentFolder } from "../../shared/written-path.ts";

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

/** Файлы, на которые текст может ссылаться, и переход к ним. */
export type TextFiles = { paths: readonly string[]; open: (path: string) => void };

/** Ссылка на файл, если по этому пути он есть. */
export function findFileLink(written: string, { paths, open }: TextFiles): TextLink | undefined {
  const path = withoutCurrentFolder(written);
  return paths.includes(path) ? { open: () => open(path) } : undefined;
}

// Requirement: ui/formatted-text / Внешние ссылки
export const createFormattedText = (markdown: string, files: TextFiles): FormattedText => ({
  markdown,
  findLink: (address) =>
    siteAddress.test(address) ? { site: address } : findFileLink(decodeAddress(address), files),
  findFile: (code) => findFileLink(code, files),
});
