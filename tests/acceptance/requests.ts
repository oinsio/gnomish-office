import { request } from "node:http";

export type Answer = { status: number; body: string };

/** Запрос с любыми заголовками. `fetch` не даёт подменить `Host`. */
type Sent = { method: string; path: string; headers: Record<string, string>; body?: string };

function send(port: number, { method, path, headers, body = "" }: Sent): Promise<Answer> {
  const { promise, resolve, reject } = Promise.withResolvers<Answer>();
  // Без длины Node.js не отправляет тело вместе с DELETE.
  const length = { "content-length": String(Buffer.byteLength(body)) };
  const all = { ...headers, ...length };
  const sent = request({ host: "127.0.0.1", port, method, path, headers: all }, (response) => {
    let received = "";
    response.on("data", (chunk) => {
      received += chunk;
    });
    response.on("end", () => resolve({ status: response.statusCode ?? 0, body: received }));
  });
  sent.on("error", reject);
  sent.end(body);
  return promise;
}

/** Просьбы к приложению мимо страницы и последний полученный ответ. */
export function createRequests(port: number) {
  const ownHeaders = {
    origin: `http://127.0.0.1:${port}`,
    "content-type": "application/json",
  };
  let last: Answer | undefined;
  let connection: Promise<unknown> = Promise.resolve();

  return {
    async send(sent: Sent) {
      last = await send(port, sent);
    },
    /** Просьба со своей страницы, такая же, как от кнопки. */
    async ask(method: string, path: string, body?: object) {
      last = await send(port, { method, path, headers: ownHeaders, body: JSON.stringify(body) });
    },
    connect(address: string) {
      connection = fetch(address);
      // Отказ проверит следующий шаг, до него ошибка не должна остановить тест.
      connection.catch(() => undefined);
    },
    connection: () => connection,
    remember(answer: Answer) {
      last = answer;
    },
    lastAnswer() {
      if (!last) throw new Error("Приложение ещё ни о чём не просили");
      return last;
    },
  };
}
