/** Очередь изменений одного файла приложения. Без неё второе изменение затёрло бы первое. */
export function createChangeQueue() {
  let lastChange: Promise<unknown> = Promise.resolve();

  /** Начинает изменение, когда закончились все прежние. Сбой одного не мешает следующим. */
  return function inTurn<Answer>(change: () => Promise<Answer>): Promise<Answer> {
    const next = lastChange.then(change);
    lastChange = next.catch(() => undefined);
    return next;
  };
}
