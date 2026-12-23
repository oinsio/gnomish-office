/** Приложение отвечает только этому компьютеру, поэтому адрес один. */
export const ownHost = "127.0.0.1";

export const officeAddress = (port: number) => `http://${ownHost}:${port}`;

/** Адреса, по которым страница просит сведения у приложения. */
export const ApiAddress = {
  health: "/api/health",
  events: "/api/events",
  folders: "/api/folders",
  searchPlaces: "/api/search-places",
} as const;

export const isApiAddress = (address: string) => address.startsWith("/api/");

/** Имя параметра с путём в запросе содержимого папки. */
export const folderPathParameter = "path";

/** Виды сообщений в потоке сведений. */
export const StreamEvent = { list: "list", alive: "alive" } as const;
