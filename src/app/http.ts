/** Имена из протокола HTTP, которыми пользуются сервер и страница. */
export const HttpStatus = {
  ok: 200,
  badRequest: 400,
  forbidden: 403,
  notFound: 404,
  serverError: 500,
} as const;

export const HttpMethod = { get: "GET", head: "HEAD", post: "POST", delete: "DELETE" } as const;

export const HttpHeader = {
  cacheControl: "cache-control",
  contentSecurityPolicy: "content-security-policy",
  contentType: "content-type",
  contentTypeOptions: "x-content-type-options",
  fetchMode: "sec-fetch-mode",
  fetchSite: "sec-fetch-site",
} as const;

export const ContentType = {
  css: "text/css; charset=utf-8",
  eventStream: "text/event-stream",
  html: "text/html; charset=utf-8",
  javascript: "text/javascript; charset=utf-8",
  model: "model/gltf-binary",
  json: "application/json",
  unknown: "application/octet-stream",
} as const;

export const CacheControl = {
  /** Браузер каждый раз спрашивает, не изменился ли файл. */
  checkEveryTime: "no-cache",
  /** Браузер ничего не сохраняет. */
  never: "no-store",
} as const;
