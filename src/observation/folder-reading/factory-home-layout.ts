import { join } from "node:path";
import type { Factory } from "../contract.ts";

/** Как Gnomish Factory раскладывает свою папку. Если она это изменит, править нужно только здесь. */
export const projectsFolderName = "projects";
const instancesFolderName = "serve";
const projectFileName = "project.yaml";
const snapshotFileName = "snapshot.json";

export const projectsFolder = (home: string) => join(home, projectsFolderName);
export const projectFolder = (home: string, project: string) => join(projectsFolder(home), project);
export const instancesFolder = (home: string, project: string) =>
  join(projectFolder(home, project), instancesFolderName);
export const projectFile = (home: string, project: string) =>
  join(projectFolder(home, project), projectFileName);
export const snapshotFile = ({ home, project, instanceName }: Factory) =>
  join(instancesFolder(home, project), instanceName, snapshotFileName);
