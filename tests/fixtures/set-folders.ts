type WrittenPassport = {
  file?: string;
  license?: string | undefined;
  scale?: number;
  motions?: unknown;
  coats?: unknown;
  switches?: unknown;
  outfit?: unknown;
  built?: string;
  painting?: unknown;
};

const roles = {
  props: [
    "floor",
    "wall",
    "window",
    "doorway",
    "workbench",
    "sofa",
    "armchair",
    "catBed",
    "arbiterSeat",
    "waitingRug",
    "statusSign",
    "banner",
    "taskCube",
    "escalationSign",
    "infraSign",
    "checkpointSign",
  ],
  actors: ["worker", "judge", "arbiter", "kitten"],
};
const statuses = ["draining", "stopping", "stopped", "unresponsive", "unknown"];

/** Котёнок двух окрасов. */
const kitten = {
  coats: [
    { code: "tabby", file: "tabby.glb", license: "own" },
    { code: "siamese", file: "siamese.glb", license: "CC0-1.0" },
  ],
};

const passportsOf = (names: string[]): Record<string, WrittenPassport> =>
  Object.fromEntries(names.map((name) => [name, { file: "sofa.glb", license: "own" }]));

/** Папка полного набора `robots`, какой её видит каталог моделей. */
export const completeSet = () => ({
  name: "robots",
  description: {
    code: "robots",
    stationLabel: "painted",
    props: passportsOf(roles.props),
    actors: { ...passportsOf(roles.actors), kitten } as Record<string, WrittenPassport>,
  },
  models: {
    "sofa.glb": "/models/sofa.glb",
    "tabby.glb": "/models/tabby.glb",
    "siamese.glb": "/models/siamese.glb",
  },
  built: {} as Record<string, { file: string; license: string; parts: string[] }>,
  texts: {
    en: {
      name: "Robots",
      coats: { tabby: "Tabby", siamese: "Siamese" } as Record<string, string>,
      phrases: Object.fromEntries(
        statuses.map((status): [string, Record<string, string>] => [status, { 1: "Beep" }]),
      ),
    },
  },
});

/** Полный набор, в котором у одной роли другой паспорт или его нет. */
export function withPassport(role: string, passport: WrittenPassport | undefined) {
  const folder = completeSet();
  const group = roles.actors.includes(role) ? "actors" : "props";
  const { [role]: _replaced, ...others } = folder.description[group];
  folder.description[group] = passport ? { ...others, [role]: passport } : others;
  return folder;
}
