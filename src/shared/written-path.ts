/** Например: ./docs/rules.md */
const currentFolder = /^(?:\.\/)+/;

/** Путь без знаков `./` в начале. Они ничего не меняют. */
export const withoutCurrentFolder = (path: string) => path.replace(currentFolder, "");

/** Адрес ссылки, в котором буквы не из латиницы записаны знаками, а не кодами вроде `%D0%BF`. */
export function decodeAddress(address: string): string {
  try {
    return decodeURI(address);
  } catch {
    // Знак процента здесь стоит сам по себе.
    return address;
  }
}
