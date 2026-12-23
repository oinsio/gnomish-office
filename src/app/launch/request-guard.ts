import type { IncomingMessage } from "node:http";

const readingMethods = new Set(["GET", "HEAD"]);

// Requirement: app/launch / Доступ только с этого компьютера
/**
 * Пришёл ли запрос от человека за этим компьютером. Слушать только 127.0.0.1 мало,
 * потому что любой сайт в том же браузере может отправить запрос на этот адрес.
 */
export function isRequestAllowed(request: IncomingMessage, port: number): boolean {
  const { host, origin } = request.headers;
  const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  if (!host || !hosts.includes(host)) return false;
  if (origin !== undefined && origin !== `http://${host}`) return false;
  if (isSentByOtherSite(request)) return false;
  if (readingMethods.has(request.method ?? "")) return true;
  return origin !== undefined && request.headers["content-type"] === "application/json";
}

/**
 * Чужая страница может запросить картинку или скрипт без заголовка `Origin`,
 * но браузер всё равно называет источник. Переход по ссылке на саму страницу разрешён.
 */
function isSentByOtherSite({ url, headers }: IncomingMessage): boolean {
  const source = headers["sec-fetch-site"];
  if (source === undefined || source === "same-origin" || source === "none") return false;
  return url?.startsWith("/api/") === true || headers["sec-fetch-mode"] !== "navigate";
}
