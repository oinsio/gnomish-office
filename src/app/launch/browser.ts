import { spawn } from "node:child_process";

const openingLimit = 3000;

const commands: Partial<Record<NodeJS.Platform, [string, ...string[]]>> = {
  darwin: ["open"],
  win32: ["cmd", "/c", "start", ""],
};

/** Просит систему открыть адрес в браузере и говорит, получилось ли. */
export function openInBrowser(address: string): Promise<boolean> {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  const [command, ...keys] = commands[process.platform] ?? ["xdg-open"];
  const child = spawn(command, [...keys, address], { stdio: "ignore", detached: true });
  // В некоторых системах команда работает, пока открыт браузер. Тогда ждать её конца незачем.
  const timer = setTimeout(resolve, openingLimit, true);
  const finish = (isOpened: boolean) => {
    clearTimeout(timer);
    resolve(isOpened);
  };
  child.on("error", () => finish(false));
  child.on("exit", (code) => finish(code === 0));
  child.unref();
  return promise;
}
