const storedName = (reason: string) => `gnomish-office.refreshed.${reason}`;
const refreshed = "yes";

export type PageRefresh = {
  /** Обновляет страницу, если по этой причине она ещё не обновлялась. Говорит, обновится ли она. */
  tryOnce: (reason: string) => boolean;
  /** Обновление помогло или не понадобилось, поэтому в следующий раз его можно попробовать снова. */
  allowAgain: (reason: string) => void;
};

/** Помнит об обновлении в этой вкладке. Без такой памяти страница обновлялась бы без конца. */
export function createPageRefresh(reload = () => location.reload()): PageRefresh {
  function tryOnce(reason: string): boolean {
    try {
      if (sessionStorage.getItem(storedName(reason)) === refreshed) return false;
      sessionStorage.setItem(storedName(reason), refreshed);
    } catch {
      // Браузер запретил хранить данные. Обновлять нельзя, потому что страница об этом забудет.
      return false;
    }
    reload();
    return true;
  }

  function allowAgain(reason: string) {
    try {
      sessionStorage.removeItem(storedName(reason));
    } catch {
      // Браузер запретил хранить данные, значит, и забывать нечего.
    }
  }

  return { tryOnce, allowAgain };
}
