import { stat } from "node:fs/promises";
import { Availability, type Factory, type NeverStartedProject } from "../contract.ts";
import {
  instancesFolder,
  projectFile,
  projectFolder,
  projectsFolder,
} from "../folder-reading/factory-home-layout.ts";
import { FolderProblem, folderProblemOf, readFolderNames } from "../folder-reading/folder-names.ts";

/** Что нашлось в одной папке фабрик. */
export type FactoryHomeContents = {
  availability: Availability;
  factories: Factory[];
  neverStartedProjects: NeverStartedProject[];
  unreadableFolders: string[];
};

const isHidden = (name: string) => name.startsWith(".");

export function emptyFactoryHome(availability: Availability): FactoryHomeContents {
  return { availability, factories: [], neverStartedProjects: [], unreadableFolders: [] };
}

/** Имена папок, кроме скрытых. Если самой папки нет, список пуст. */
async function readVisibleNames(path: string): Promise<string[]> {
  try {
    return (await readFolderNames(path)).filter((name) => !isHidden(name));
  } catch (error) {
    const problem = folderProblemOf(error);
    if (problem === FolderProblem.notFound || problem === FolderProblem.notAFolder) return [];
    throw error;
  }
}

async function isConfigured(home: string, project: string): Promise<boolean> {
  try {
    return (await stat(projectFile(home, project))).isFile();
  } catch (error) {
    if (folderProblemOf(error) === FolderProblem.notFound) return false;
    throw error;
  }
}

async function addProject(contents: FactoryHomeContents, home: string, project: string) {
  const instanceNames = await readVisibleNames(instancesFolder(home, project));
  for (const instanceName of instanceNames) {
    contents.factories.push({ home, project, instanceName });
  }
  if (instanceNames.length === 0 && (await isConfigured(home, project))) {
    contents.neverStartedProjects.push({ home, project });
  }
}

async function readProjects(home: string): Promise<FactoryHomeContents> {
  const contents = emptyFactoryHome(Availability.available);
  // Папки читаются по одной. Зависший диск тогда занимает одно системное чтение, а не все сразу.
  for (const project of await readVisibleNames(projectsFolder(home))) {
    try {
      await addProject(contents, home, project);
    } catch (error) {
      if (!folderProblemOf(error)) throw error;
      contents.unreadableFolders.push(projectFolder(home, project));
    }
  }
  return contents;
}

const availabilityByProblem = {
  [FolderProblem.notFound]: Availability.notFound,
  [FolderProblem.notAFolder]: Availability.notFound,
  [FolderProblem.noAccess]: Availability.noAccess,
} as const;

// Requirement: observation/factory-discovery / Что считается фабрикой
// Requirement: observation/factory-discovery / Незапускавшийся проект
// Requirement: observation/factory-discovery / Папка фабрик остаётся нетронутой
/** Находит фабрики и незапускавшиеся проекты в одной папке фабрик. */
export async function readFactoryHome(home: string): Promise<FactoryHomeContents> {
  try {
    // Без этой проверки отсутствующая папка фабрик выглядела бы доступной и пустой.
    await readFolderNames(home);
    return await readProjects(home);
  } catch (error) {
    const problem = folderProblemOf(error);
    return emptyFactoryHome(problem ? availabilityByProblem[problem] : Availability.unreadable);
  }
}
