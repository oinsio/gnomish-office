/** Имя владельца, хранилища или сервера. Имя из одних точек увело бы адрес в другую папку. */
const name = String.raw`(?!\.+[/#])[\w.-]+`;

/** Например: `github:anna/bakery#155` или `github:git.firma.ru/anna/bakery#155` */
const knownId = new RegExp(
  `^github:(?:(?<server>${name})/)?(?<owner>${name})/(?<repository>${name})#(?<number>[0-9]+)$`,
);

const webScheme = "https:";
const usualServer = "github.com";

/** Адрес страницы задачи. Его нет, если идентификатор записан не так, как у GitHub. */
export function addressOfIssue(taskId: string): string | undefined {
  const parts = knownId.exec(taskId)?.groups;
  if (!parts) return undefined;
  const { server = usualServer, owner, repository, number } = parts;
  return `${webScheme}//${server}/${owner}/${repository}/issues/${number}`;
}
