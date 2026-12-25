import { isAbsolute, join, resolve } from "node:path";

/** Так в начале пути сокращают домашнюю папку. */
const homeSign = "~";

/** Полный путь из того, что ввёл человек, или `undefined`, если путь неполный. */
export function expandTypedPath(typed: string, homeFolder: string): string | undefined {
  const path = typed.trim();
  if (path === homeSign || path.startsWith(`${homeSign}/`))
    return join(homeFolder, path.slice(homeSign.length));
  return isAbsolute(path) ? resolve(path) : undefined;
}
