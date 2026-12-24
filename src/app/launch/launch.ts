import { join } from "node:path";
import { createDiscovery } from "../../observation/discovery.ts";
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
/** Открытые страницы держат подключения. Система закроет их вместе с программой и освободит адрес. */
function stopOnSignal(): void {
  process.on("SIGINT", () => process.exit(0));
  process.on("SIGTERM", () => process.exit(0));
}

/** Запускает сервер. Если система не дала занять адрес, возвращает её код ошибки. */
async function startOffice(settings: Settings, root: string): Promise<string | undefined> {
  const { port, isDevelopment, searchPlaces } = settings;
  const discovery = createDiscovery(searchPlaces);
  const server = await createOfficeServer(discovery, { port, root, isDevelopment });
  return listen(server, port);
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
      const refusal = await startOffice(settings, root);
      if (refusal !== undefined) return refuse(explainRefusal(refusal, port, texts));
      stopOnSignal();
      say(t("terminal.opened", { address }));
      break;
    }
  }
  if (settings.opensBrowser) await showPage(address, texts);
}
