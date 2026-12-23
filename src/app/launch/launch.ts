import { join } from "node:path";
import { createDiscovery } from "../../observation/discovery.ts";
import type { InterfaceTexts } from "../../ui/interface-texts.ts";
import { findOccupant } from "./address-occupant.ts";
import { openInBrowser } from "./browser.ts";
import { createOfficeServer, listen } from "./office-server.ts";
import type { Settings } from "./settings.ts";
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

// Requirement: app/launch / Запуск одной командой
// Requirement: app/launch / Запуск без браузера
// Requirement: app/launch / Повторный запуск
/** Запускает приложение или открывает страницу уже работающего. `root` это папка пакета. */
export async function launch(settings: Settings, root: string): Promise<void> {
  const texts = await readTerminalTexts(join(root, "src/ui/locales"), settings.systemLanguage);
  const { t } = texts;
  if ("wrongValue" in settings.port) {
    return refuse(t("terminal.wrongPort", { value: settings.port.wrongValue }));
  }
  const { port } = settings.port;
  const address = `http://127.0.0.1:${port}`;

  const occupant = await findOccupant(port);
  if (occupant === "other") return refuse(t("terminal.portTaken", { port }));
  if (occupant === "nobody") {
    const discovery = createDiscovery(settings.searchPlaces);
    const { isDevelopment } = settings;
    const server = await createOfficeServer(discovery, { port, root, isDevelopment });
    const refusal = await listen(server, port);
    // Другая программа могла занять порт уже после проверки.
    if (refusal === "EADDRINUSE") return refuse(t("terminal.portTaken", { port }));
    if (refusal) return refuse(t("terminal.portRefused", { port, reason: refusal }));
    stopOnSignal();
  }
  say(t(occupant === "nobody" ? "terminal.opened" : "terminal.alreadyRunning", { address }));
  if (settings.opensBrowser) await showPage(address, texts);
}
