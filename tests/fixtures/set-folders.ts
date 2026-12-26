type WrittenPassport = {
  file: string;
  license?: string | undefined;
  scale?: number;
  motions?: unknown;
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

const passportsOf = (names: string[]): Record<string, WrittenPassport> =>
  Object.fromEntries(names.map((name) => [name, { file: "sofa.glb", license: "own" }]));

/** Папка полного набора `robots`, какой её видит каталог моделей. */
export const completeSet = () => ({
  name: "robots",
  description: {
    code: "robots",
    props: passportsOf(roles.props),
    actors: passportsOf(roles.actors),
  },
  models: { "sofa.glb": "/models/sofa.glb" },
  texts: {
    en: {
      name: "Robots",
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
