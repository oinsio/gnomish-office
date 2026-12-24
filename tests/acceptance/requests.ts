import { request } from "node:http";

/** Ответ приложения на запрос. */
export type OfficeAnswer = { status: number; body: string };

/** Запрос с любыми заголовками. `fetch` не даёт подменить `Host`. */
type OutgoingRequest = {
  method: string;
  path: string;
  headers: Record<string, string>;
  body?: string;
};

function send(
  port: number,
  { method, path, headers, body = "" }: OutgoingRequest,
): Promise<OfficeAnswer> {
  const { promise, resolve, reject } = Promise.withResolvers<OfficeAnswer>();
  // Без длины Node.js не отправляет тело вместе с DELETE.
  const allHeaders = { ...headers, "content-length": String(Buffer.byteLength(body)) };
  const address = { host: "127.0.0.1", port, method, path, headers: allHeaders };
  const outgoing = request(address, (response) => {
    let received = "";
    response.on("data", (chunk) => {
      received += chunk;
    });
    response.on("end", () => resolve({ status: response.statusCode ?? 0, body: received }));
  });
  outgoing.on("error", reject);
  outgoing.end(body);
  return promise;
}

/** Просьбы к приложению мимо страницы и последний полученный ответ. */
export function createRequests(port: number) {
  const ownHeaders = {
    origin: `http://127.0.0.1:${port}`,
    "content-type": "application/json",
  };
  let last: OfficeAnswer | undefined;
  let connection: Promise<unknown> = Promise.resolve();

  return {
    async send(outgoing: OutgoingRequest) {
      last = await send(port, outgoing);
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
    remember(answer: OfficeAnswer) {
      last = answer;
    },
    lastAnswer() {
      if (!last) throw new Error("Приложение ещё ни о чём не просили");
      return last;
    },
  };
}
