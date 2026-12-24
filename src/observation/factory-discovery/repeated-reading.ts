const pauseBetweenReadingsMs = 1000;

/**
 * Читает снова и снова, пока не остановят. Пауза начинается после прежнего чтения, поэтому
 * зависший диск занят одним чтением, а не многими. После остановки `isStopped` говорит «да».
 */
export function readRepeatedly(read: (isStopped: () => boolean) => Promise<void>): () => void {
  let timer: NodeJS.Timeout | undefined;
  let hasStopped = false;

  async function readOnce() {
    await read(() => hasStopped);
    if (!hasStopped) timer = setTimeout(readOnce, pauseBetweenReadingsMs);
  }

  void readOnce();
  return () => {
    hasStopped = true;
    clearTimeout(timer);
  };
}
