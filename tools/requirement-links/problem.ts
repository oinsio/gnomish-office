/** Место в файле проекта. */
export type Place = { file: string; line: number };

/** Ошибка в связях: где она, что не так и как исправить. */
export type Problem = Place & { message: string; advice: string };

/** Сообщает об ошибке, найденной при чтении. Чтение после неё продолжается. */
export type Report = (problem: Problem) => void;
