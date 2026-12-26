import type { ValueOf } from "../shared/named-values.ts";

/** Адреса страниц, которые видит человек. */
export const PageAddress = { main: "/", settings: "/settings", workshop: "/workshop" } as const;
export type PageAddress = ValueOf<typeof PageAddress>;
