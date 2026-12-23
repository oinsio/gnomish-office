import { homedir } from "node:os";
import { join } from "node:path";
import { defaultFactoryHome } from "../../observation/discovery.ts";

const defaultPort = 4747;
const highestPort = 65535;

export type PortSetting = { port: number } | { wrongValue: string };

/** Порт из `GNOMISH_OFFICE_PORT`. Пустое значение считается незаданным, как и в `GNOMISH_HOME`. */
export function readPort(value: string | undefined): PortSetting {
  if (!value) return { port: defaultPort };
  const port = /^\d+$/.test(value) ? Number(value) : 0;
  return port >= 1 && port <= highestPort ? { port } : { wrongValue: value };
}

/** Всё, что приложение узнаёт из ключей команды, переменных окружения и настроек системы. */
export function readSettings(keys: readonly string[]) {
  const homeFolder = homedir();
  return {
    port: readPort(process.env.GNOMISH_OFFICE_PORT),
    opensBrowser: !keys.includes("--no-open"),
    isDevelopment: keys.includes("--dev"),
    systemLanguage: Intl.DateTimeFormat().resolvedOptions().locale,
    searchPlaces: {
      homeFolder,
      defaultHome: defaultFactoryHome(process.env.GNOMISH_HOME, homeFolder),
      placesFile: join(homeFolder, ".gnomish-office", "search-places.json"),
    },
  };
}

export type Settings = ReturnType<typeof readSettings>;
