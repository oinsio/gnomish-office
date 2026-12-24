/** Приложение отвечает только этому компьютеру, поэтому адрес один. */
export const ownHost = "127.0.0.1";

const protocol = "http://";

/** Адрес сайта по имени узла из заголовка `Host`. */
export const siteAddress = (host: string) => `${protocol}${host}`;

export const officeAddress = (port: number) => siteAddress(`${ownHost}:${port}`);

const apiRoot = "/api/";

/** Адреса, по которым страница просит сведения у приложения. */
export const ApiAddress = {
  health: `${apiRoot}health`,
  events: `${apiRoot}events`,
  folders: `${apiRoot}folders`,
  searchPlaces: `${apiRoot}search-places`,
} as const;

export const isApiAddress = (address: string) => address.startsWith(apiRoot);

/** Имя параметра с путём в запросе содержимого папки. */
export const folderPathParameter = "path";

/** Виды сообщений в потоке сведений. */
export const StreamEvent = { list: "list", alive: "alive" } as const;
