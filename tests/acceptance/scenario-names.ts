import { findFreePort } from "../fixtures/office-process.ts";

const usualPort = "4747";
const otherPort = "4700";

/** Порты и сетевые адреса из сценариев. Каждый порт заменён своим свободным, чтобы тесты не мешали
 * друг другу и приложению, которое уже работает у человека. */
export async function createScenarioNames(realPath: (text: string) => string) {
  const actual = new Map([
    [usualPort, String(await findFreePort())],
    [otherPort, String(await findFreePort())],
  ]);
  const port = (named = usualPort) => Number(actual.get(named) ?? named);
  return {
    port,
    /** Даёт адресу из сценария настоящее значение на этом компьютере. */
    nameAddress: (named: string, address: string) => actual.set(named, address),
    /** Текст сценария, в котором пути, порты и адреса заменены настоящими. */
    real: (text: string) =>
      [...actual].reduce((changed, [named, now]) => changed.replaceAll(named, now), realPath(text)),
  };
}
