import type { Page } from "@playwright/test";

declare global {
  interface Window {
    receivedMessages?: string[];
  }
}

/** Запоминает всё, что приложение прислало странице. */
export async function recordMessages(page: Page) {
  await page.addInitScript(() => {
    const received: string[] = [];
    window.receivedMessages = received;
    const listen = EventSource.prototype.addEventListener;
    EventSource.prototype.addEventListener = function (
      this: EventSource,
      type: string,
      ...rest: [never]
    ) {
      listen.call(this, type, (event: Event) => {
        if (event instanceof MessageEvent) received.push(String(event.data));
      });
      listen.call(this, type, ...rest);
    };
  });
  return { all: () => page.evaluate(() => window.receivedMessages ?? []) };
}

export type ReceivedMessages = Awaited<ReturnType<typeof recordMessages>>;
