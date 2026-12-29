/** Номер, которым сценарий называет задачу: `155` у `github:anna/bakery#155`. */
export const numberOfTask = (taskId: string) => taskId.slice(taskId.lastIndexOf("#") + 1);
