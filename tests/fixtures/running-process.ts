/** Есть ли сейчас на компьютере процесс с таким номером. Сигнал 0 ничего не делает с процессом. */
export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
