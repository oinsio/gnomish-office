import { posix } from "node:path";

/** Папка закона в проекте. */
const lawFolder = ".gnomish/";
const upperFolder = "..";
const repositoryFolder = ".git";

/** Знаки, которые закончили бы строку с именем файла на входе Git. */
const endsLine = /[\n\r\0]/;
const siteAddress = /^[a-z][a-z\d+.-]*:/i;
/** Например: ./docs/rules.md */
const currentFolder = /^(?:\.\/)+/;

/** Лежит ли файл в папке закона. Путь считается от корня проекта. */
export const isLawPath = (path: string) => path.startsWith(lawFolder);

// Requirement: observation/law-reading / Какие тексты закона читаются
/** Путь от папки закона как путь от корня проекта. Если он выходит из этой папки, пути нет. */
export function toProjectPath(path: string): string | undefined {
  if (path === "" || posix.isAbsolute(path)) return undefined;
  const fromRoot = posix.join(lawFolder, path);
  return isLawPath(fromRoot) ? fromRoot : undefined;
}

/** Можно ли спросить у Git файл с таким путём от корня проекта. */
export function isReadablePath(path: string): boolean {
  const folders = path.split("/");
  return (
    path !== "" &&
    !endsLine.test(path) &&
    !posix.isAbsolute(path) &&
    !folders.includes(upperFolder) &&
    folders[0]?.toLowerCase() !== repositoryFolder
  );
}

/** Блок кода от ограды до такой же или более длинной ограды, а без неё до конца текста. */
const codeBlock = /^ {0,3}(`{3,}|~{3,}).*(?:\n[\s\S]*?)??(?:\n {0,3}\1[`~]*[ \t]*$|(?![\s\S]))/gm;
/** Код в строке: `docs/rules.md` */
const inlineCode = /(?<!`)(`+)(?!`)([^`]+)\1(?!`)/g;
/** Адрес ссылки: [правила](docs/rules.md) или [правила](<docs/rules.md>) */
const linkAddress = /\]\(\s*<?([^\s()<>]+)>?(?:[ \t][^)\n]*)?\)/g;
/** Ссылка, адрес которой назван отдельной строкой. Например: [правила]: docs/rules.md */
const linkDefinition = /^ {0,3}\[[^\]\n]+\]:\s*<?([^\s<>]+)>?/gm;

/** В адресе ссылки буквы не из латиницы бывают записаны кодами: `%D0%BF`. */
function decodeAddress(address: string): string {
  try {
    return decodeURI(address);
  } catch {
    // Знак процента здесь стоит сам по себе.
    return address;
  }
}

// Requirement: observation/law-reading / Какие пути в тексте ведут к файлу
/** Всё, что в тексте записано как путь к файлу. Есть ли такие файлы в коммите, знает только Git. */
export function findMentions(text: string): string[] {
  const outsideBlocks = text.replaceAll("\r\n", "\n").replaceAll(codeBlock, "");
  const codes = Array.from(outsideBlocks.matchAll(inlineCode), ([, , code = ""]) => code.trim());
  const addresses = [linkAddress, linkDefinition]
    .flatMap((form) => Array.from(outsideBlocks.matchAll(form), ([, address = ""]) => address))
    .filter((address) => !siteAddress.test(address))
    .map(decodeAddress);
  const paths = [...codes, ...addresses]
    .filter((mention) => !/\s/.test(mention))
    .map((mention) => mention.replace(currentFolder, ""))
    .filter(isReadablePath);
  return [...new Set(paths)];
}
