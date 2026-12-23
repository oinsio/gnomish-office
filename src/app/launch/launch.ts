import { join } from "node:path";
import { createDiscovery } from "../../observation/discovery.ts";
import type { InterfaceTexts } from "../../ui/interface-texts.ts";
import { officeAddress } from "../office-address.ts";
import { findOccupant, Occupant } from "./address-occupant.ts";
import { openInBrowser } from "./browser.ts";
import { createOfficeServer, listen } from "./office-server.ts";
import { readSettings, type SettingSources, type Settings } from "./settings.ts";
import { readTerminalTexts } from "./terminal-texts.ts";

const say = (message: string) => process.stdout.write(`${message}\n`);

function refuse(message: string): void {
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}

async function showPage(address: string, { t }: InterfaceTexts): Promise<void> {
  if (!(await openInBrowser(address))) say(t("terminal.browserFailed", { address }));
}

// Requirement: app/launch / Завершение приложения
/** Открытые страницы держат подключения. Система закроет их вместе с программой и освободит адрес. */
function stopOnSignal(): void {
  process.on("SIGINT", () => process.exit(0));
  process.on("SIGTERM", () => process.exit(0));
}

const addressInUse = "EADDRINUSE";

/** Запускает сервер и говорит, занял ли он адрес. Причину отказа сообщает сам. */
async function startOffice(settings: Settings, root: string, { t }: InterfaceTexts) {
  const discovery = createDiscovery(settings.searchPlaces);
  const { port, isDevelopment } = settings;
  const server = await createOfficeServer(discovery, { port, root, isDevelopment });
  const reason = await listen(server, port);
  if (reason === undefined) {
    stopOnSignal();
    return true;
  }
  // Другая программа могла занять порт уже после проверки.
  const isTaken = reason === addressInUse;
  refuse(isTaken ? t("terminal.portTaken", { port }) : t("terminal.portRefused", { port, reason }));
  return false;
}

// Requirement: app/launch / Запуск одной командой
// Requirement: app/launch / Запуск без браузера
// Requirement: app/launch / Повторный запуск
/** Запускает приложение или открывает страницу уже работающего. `root` это папка пакета. */
export async function launch(sources: SettingSources, root: string): Promise<void> {
  const localesFolder = join(root, "src/ui/locales");
  const texts = await readTerminalTexts(localesFolder, sources.computer.systemLanguage);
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
    case Occupant.nobody:
      if (!(await startOffice(settings, root, texts))) return;
      say(t("terminal.opened", { address }));
      break;
  }
  if (settings.opensBrowser) await showPage(address, texts);
}
