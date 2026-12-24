import { randomUUID } from "node:crypto";
import type { OpenPage } from "../../observation/observation.ts";

/** Помнит, какому подключению принадлежит открытая страница. */
export function createPageConnections() {
  const pages = new Map<string, OpenPage>();
  return {
    /** Возвращает номер подключения. */
    add(page: OpenPage): string {
      const connection = randomUUID();
      pages.set(connection, page);
      return connection;
    },
    find: (connection: string) => pages.get(connection),
    remove: (connection: string) => {
      pages.delete(connection);
    },
  };
}

export type PageConnections = ReturnType<typeof createPageConnections>;
