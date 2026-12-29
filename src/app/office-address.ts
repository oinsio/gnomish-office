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
  openFactory: `${apiRoot}open-factory`,
  openTask: `${apiRoot}open-task`,
  openStage: `${apiRoot}open-stage`,
  openLawSwitch: `${apiRoot}open-law-switch`,
  lawFile: `${apiRoot}law-file`,
  lawStage: `${apiRoot}law-stage`,
  sharedInstructions: `${apiRoot}shared-instructions`,
  factoryClone: `${apiRoot}factory-clone`,
  factoryExecutable: `${apiRoot}factory-executable`,
  hidden: `${apiRoot}hidden`,
  checkInterval: `${apiRoot}check-interval`,
  awaitingTasks: `${apiRoot}awaiting-tasks`,
} as const;

export const isApiAddress = (address: string) => address.startsWith(apiRoot);

/** Имя параметра с путём в запросе содержимого папки. */
export const folderPathParameter = "path";

/** Виды сообщений в потоке сведений. */
export const StreamEvent = {
  list: "list",
  details: "details",
  awaiting: "awaiting",
  pipelines: "pipelines",
  documents: "documents",
  laws: "laws",
  taskLaws: "taskLaws",
  /** Номер подключения. Называя его, страница сообщает, что на ней открыто. */
  connected: "connected",
  alive: "alive",
} as const;
