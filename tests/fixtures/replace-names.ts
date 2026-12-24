/**
 * Заменяет имена из текста сценария настоящими значениями. Все имена ищутся в исходном тексте сразу,
 * поэтому подставленный порт `54700` не примут за имя `4700`.
 */
export function replaceNames(text: string, actual: ReadonlyMap<string, string>): string {
  const anyName = new RegExp([...actual.keys()].map(RegExp.escape).join("|"), "g");
  return text.replace(anyName, (name) => actual.get(name) ?? name);
}
