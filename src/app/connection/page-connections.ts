import { randomUUID } from "node:crypto";
import type { OpenPage } from "../../observation/observation.ts";

/** Помнит, какому подключению принадлежит открытая страница. */
export function createPageConnections() {
  const pages = new Map<string, OpenPage>();

  /** Возвращает номер подключения. */
  function add(page: OpenPage): string {
    const connection = randomUUID();
    pages.set(connection, page);
    return connection;
  }

  return {
    add,
    find: (connection: string) => pages.get(connection),
    remove: (connection: string) => {
      pages.delete(connection);
    },
  };
}

export type PageConnections = ReturnType<typeof createPageConnections>;
