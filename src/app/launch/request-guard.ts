import type { IncomingMessage } from "node:http";
import { ContentType, HttpHeader, HttpMethod } from "../http.ts";
import { isApiAddress, ownHost, siteAddress } from "../office-address.ts";

const readingMethods: readonly string[] = [HttpMethod.get, HttpMethod.head];

/** Как браузер называет источник запроса в заголовке `Sec-Fetch-Site`. */
const FetchSite = { ownPage: "same-origin", typedByHuman: "none" } as const;
const ownSites: readonly unknown[] = [FetchSite.ownPage, FetchSite.typedByHuman];

const openingPage = "navigate";

// Requirement: app/launch / Доступ только с этого компьютера
/**
 * Пришёл ли запрос от человека за этим компьютером. Слушать только свой адрес мало,
 * потому что любой сайт в том же браузере может отправить запрос на него.
 */
export function isRequestAllowed(request: IncomingMessage, port: number): boolean {
  return (
    isAddressedToOffice(request, port) &&
    !isSentByOtherSite(request) &&
    (onlyReads(request) || isChangeFromOwnPage(request))
  );
}

/** Чужое имя может указывать на этот компьютер, поэтому имя в запросе должно быть нашим. */
function isAddressedToOffice({ headers }: IncomingMessage, port: number): boolean {
  return headers.host === `${ownHost}:${port}` || headers.host === `localhost:${port}`;
}

function isSentByOtherSite(request: IncomingMessage): boolean {
  return namesOtherOrigin(request) || (isMarkedAsForeign(request) && !opensPageByLink(request));
}

const hasOrigin = ({ headers }: IncomingMessage) => headers.origin !== undefined;

function namesOtherOrigin(request: IncomingMessage): boolean {
  const { origin, host = "" } = request.headers;
  return hasOrigin(request) && origin !== siteAddress(host);
}

/** Картинку или скрипт чужая страница запрашивает без `Origin`, но браузер всё равно помечает запрос. */
function isMarkedAsForeign({ headers }: IncomingMessage): boolean {
  const site = headers[HttpHeader.fetchSite];
  return site !== undefined && !ownSites.includes(site);
}

/** Человек нажал на другом сайте ссылку, которая ведёт на нашу страницу. */
function opensPageByLink({ url = "", headers }: IncomingMessage): boolean {
  return headers[HttpHeader.fetchMode] === openingPage && !isApiAddress(url);
}

const onlyReads = ({ method = "" }: IncomingMessage) => readingMethods.includes(method);

/** Обычная форма чужого сайта не может отправить JSON без разрешения, поэтому тип содержимого важен. */
function isChangeFromOwnPage(request: IncomingMessage): boolean {
  return hasOrigin(request) && request.headers[HttpHeader.contentType] === ContentType.json;
}
