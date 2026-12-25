/** Настройки Git этого компьютера не должны влиять на временное хранилище. */
export const withoutComputerSettings = {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};

/** Без настроек компьютера Git не знает, от чьего имени делать коммит. */
export const agentAsAuthor = {
  GIT_AUTHOR_NAME: "Агент",
  GIT_AUTHOR_EMAIL: "agent@example.com",
  GIT_COMMITTER_NAME: "Агент",
  GIT_COMMITTER_EMAIL: "agent@example.com",
};
