const storedName = "gnomish-office.refreshed";
const refreshed = "yes";

export type PageRefresh = {
  /** Обновляет страницу, если по этой причине она ещё не обновлялась. Говорит, обновится ли она. */
  tryOnce: () => boolean;
  /** Обновление помогло или не понадобилось, поэтому в следующий раз его можно попробовать снова. */
  allowAgain: () => void;
};

/** Помнит об обновлении в этой вкладке. Без такой памяти страница обновлялась бы без конца. */
export function createPageRefresh(reload = () => location.reload()): PageRefresh {
  return {
    tryOnce() {
      try {
        if (sessionStorage.getItem(storedName) === refreshed) return false;
        sessionStorage.setItem(storedName, refreshed);
      } catch {
        // Браузер запретил хранить данные. Обновлять нельзя, потому что страница об этом забудет.
        return false;
      }
      reload();
      return true;
    },
    allowAgain() {
      try {
        sessionStorage.removeItem(storedName);
      } catch {
        // Браузер запретил хранить данные, значит, и забывать нечего.
      }
    },
  };
}
