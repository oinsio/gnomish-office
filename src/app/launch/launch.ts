import { join } from "node:path";
import { createObservation, type Observation } from "../../observation/observation.ts";
import { systemClock } from "../../shared/clock.ts";
import type { InterfaceTexts } from "../../ui/interface-texts.ts";
import { officeAddress } from "../office-address.ts";
import { findOccupant, Occupant } from "./address-occupant.ts";
import { openInBrowser } from "./browser.ts";
import { createOfficeServer, listen } from "./office-server.ts";
import { readSettings, type SettingSources, type Settings } from "./settings.ts";
import { readTerminalTexts } from "./terminal-texts.ts";

const localesFolder = "src/ui/locales";
const addressInUse = "EADDRINUSE";

const say = (message: string) => process.stdout.write(`${message}\n`);

function refuse(message: string): void {
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}

async function showPage(address: string, { t }: InterfaceTexts): Promise<void> {
  if (!(await openInBrowser(address))) say(t("terminal.browserFailed", { address }));
}

// Requirement: app/launch / Завершение приложения
/**
 * Открытые страницы держат подключения. Система закроет их вместе с программой и освободит адрес.
 * Исполняемые файлы фабрик система не остановит, поэтому сначала их завершает само приложение.
 */
function stopOnSignal({ stopPrograms }: Observation): void {
  const stop = () => void stopPrograms().finally(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

/** Запускает сервер. Если система не дала занять адрес, возвращает её код ошибки. */
async function startOffice(
  { port, isDevelopment, searchPlaces, executablesFile }: Settings,
  { environment }: SettingSources,
  root: string,
): Promise<string | undefined> {
  const observation = createObservation(
    { ...searchPlaces, executablesFile },
    environment,
    systemClock,
  );
  const server = await createOfficeServer(observation, { port, root, isDevelopment });
  const refusal = await listen(server, port);
  if (refusal === undefined) stopOnSignal(observation);
  return refusal;
}

/** Другая программа могла занять порт уже после проверки. */
const explainRefusal = (reason: string, port: number, { t }: InterfaceTexts) =>
  reason === addressInUse
    ? t("terminal.portTaken", { port })
    : t("terminal.portRefused", { port, reason });

// Requirement: app/launch / Запуск одной командой
// Requirement: app/launch / Запуск без браузера
// Requirement: app/launch / Повторный запуск
/** Запускает приложение или открывает страницу уже работающего. `root` это папка пакета. */
export async function launch(sources: SettingSources, root: string): Promise<void> {
  const { systemLanguage } = sources.computer;
  const texts = await readTerminalTexts(join(root, localesFolder), systemLanguage);
  const { t } = texts;
  const settings = readSettings(sources);
  if ("wrong" in settings) {
    const { name, value } = settings.wrong;
    return refuse(t(`terminal.wrongSetting.${name}`, { value }));
  }

  const { port } = settings;
  const address = officeAddress(port);
  switch (await findOccupant(port)) {
    case Occupant.otherProgram:
      return refuse(t("terminal.portTaken", { port }));
    case Occupant.office:
      say(t("terminal.alreadyRunning", { address }));
      break;
    case Occupant.nobody: {
      const refusal = await startOffice(settings, sources, root);
      if (refusal !== undefined) return refuse(explainRefusal(refusal, port, texts));
      say(t("terminal.opened", { address }));
      break;
    }
  }
  if (settings.opensBrowser) await showPage(address, texts);
}
