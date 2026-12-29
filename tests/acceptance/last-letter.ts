/** Последний знак стоит внутри окна, а не за его краем. */
export const isLastLetterShown = (text: Element) => {
  const letters = document.createRange();
  const node = text.lastChild;
  const length = node?.textContent?.length ?? 0;
  if (!node || length === 0) return false;
  letters.setStart(node, length - 1);
  letters.setEnd(node, length);
  const letter = letters.getBoundingClientRect();
  const window = text.closest("dialog")?.getBoundingClientRect();
  return window !== undefined && letter.top >= window.top && letter.bottom <= window.bottom;
};
