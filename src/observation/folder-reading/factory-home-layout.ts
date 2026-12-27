import { join } from "node:path";
import type { Factory } from "../contract.ts";

/** Как Gnomish Factory раскладывает свою папку. Если она это изменит, править нужно только здесь. */
export const projectsFolderName = "projects";
const instancesFolderName = "serve";
const projectFileName = "project.yaml";
const snapshotFileName = "snapshot.json";
const logsFolderName = "logs";

export const projectsFolder = (home: string) => join(home, projectsFolderName);
export const projectFolder = (home: string, project: string) => join(projectsFolder(home), project);
export const instancesFolder = (home: string, project: string) =>
  join(projectFolder(home, project), instancesFolderName);
export const projectFile = (home: string, project: string) =>
  join(projectFolder(home, project), projectFileName);
/** Папка, в которой фабрика ведёт снимок состояния и журнал. */
export const instanceFolder = ({ home, project, instanceName }: Factory) =>
  join(instancesFolder(home, project), instanceName);
export const snapshotFile = (factory: Factory) => join(instanceFolder(factory), snapshotFileName);

/** Текстовый журнал, в который фабрика пишет сегодня. */
export const logFile = ({ home, project, instanceName }: Factory) =>
  join(projectFolder(home, project), logsFolderName, `${instanceName}.log`);

/** Журнал разложен по дням: `ledger-2026-01-15.jsonl`. */
export const isLedgerFile = (name: string) => /^ledger-.+\.jsonl$/.test(name);
