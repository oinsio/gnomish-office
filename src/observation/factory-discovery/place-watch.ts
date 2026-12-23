import { Availability } from "../contract.ts";
import { late, within } from "../folder-reading/deadline.ts";
import { emptyFactoryHome, type FactoryHomeContents } from "./factory-home.ts";

export const pauseBetweenReadingsMs = 1000;
const silenceLimitMs = 1000;

export type PlaceWatch = { contents: FactoryHomeContents | undefined; stop: () => void };

// Requirement: observation/factory-discovery / Недоступное место
/**
 * Перечитывает одну папку фабрик раз в секунду и сообщает о каждом чтении.
 * Новое чтение начинается только после прежнего, даже если оно зависло.
 */
export function watchPlace(
  read: () => Promise<FactoryHomeContents>,
  onRead: () => void,
): PlaceWatch {
  let timer: NodeJS.Timeout | undefined;
  let isStopped = false;
  const watch: PlaceWatch = {
    contents: undefined,
    stop: () => {
      isStopped = true;
      clearTimeout(timer);
    },
  };

  async function readOnce() {
    const reading = read();
    const answer = await within(silenceLimitMs, reading);
    if (isStopped) return;
    watch.contents = answer === late ? emptyFactoryHome(Availability.notResponding) : answer;
    onRead();
    await reading;
    if (!isStopped) timer = setTimeout(readOnce, pauseBetweenReadingsMs);
  }

  void readOnce();
  return watch;
}
