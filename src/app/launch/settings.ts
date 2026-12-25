import { join } from "node:path";
import { z } from "zod";
import { defaultFactoryHome } from "../../observation/discovery.ts";

const defaultPort = 4747;
const highestPort = 65535;
const applicationFolder = ".gnomish-office";
const placesFileName = "search-places.json";
const hiddenFileName = "hidden.json";
const settingsFileName = "settings.json";
const executablesFileName = "factory-executables.json";

/** Пустая переменная считается незаданной. */
const unlessEmpty = <Schema extends z.ZodType>(schema: Schema) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema);

const portSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().min(1).max(highestPort));

/** Все переменные окружения, которые понимает приложение. Новая добавляется строкой здесь. */
const environmentSchema = z.object({
  GNOMISH_OFFICE_PORT: unlessEmpty(portSchema.default(defaultPort)),
  GNOMISH_HOME: unlessEmpty(z.string().optional()),
});

/** Все ключи команды. Незнакомый ключ ничего не меняет. */
const CommandKey = { withoutBrowser: "--no-open", development: "--dev" } as const;

export type SettingSources = {
  environment: NodeJS.ProcessEnv;
  keys: readonly string[];
  computer: { homeFolder: string; systemLanguage: string };
};

/** Переменная с неверным значением. Для `GNOMISH_HOME` подходит любой текст, поэтому её здесь нет. */
export type WrongSetting = {
  name: Exclude<keyof z.input<typeof environmentSchema>, "GNOMISH_HOME">;
  value: string;
};

export type Settings = {
  port: number;
  opensBrowser: boolean;
  isDevelopment: boolean;
  searchPlaces: { homeFolder: string; defaultHome: string; placesFile: string };
  /** Файл, в котором приложение помнит скрытые фабрики и проекты. */
  hiddenFile: string;
  /** Файл с общими настройками приложения. */
  settingsFile: string;
  /** Файл с клонами и путями к исполняемым файлам фабрик. */
  executablesFile: string;
};

function findWrongSetting(error: z.ZodError, environment: NodeJS.ProcessEnv): WrongSetting {
  const name = error.issues[0]?.path[0] as WrongSetting["name"];
  return { name, value: environment[name] ?? "" };
}

/** Проверенные настройки или первая переменная с неверным значением. */
export function readSettings(sources: SettingSources): Settings | { wrong: WrongSetting } {
  const { environment, keys, computer } = sources;
  const parsed = environmentSchema.safeParse(environment);
  if (!parsed.success) return { wrong: findWrongSetting(parsed.error, environment) };
  const { homeFolder } = computer;
  return {
    port: parsed.data.GNOMISH_OFFICE_PORT,
    opensBrowser: !keys.includes(CommandKey.withoutBrowser),
    isDevelopment: keys.includes(CommandKey.development),
    searchPlaces: {
      homeFolder,
      defaultHome: defaultFactoryHome(parsed.data.GNOMISH_HOME, homeFolder),
      placesFile: join(homeFolder, applicationFolder, placesFileName),
    },
    hiddenFile: join(homeFolder, applicationFolder, hiddenFileName),
    settingsFile: join(homeFolder, applicationFolder, settingsFileName),
    executablesFile: join(homeFolder, applicationFolder, executablesFileName),
  };
}
