/** Все тексты в «ёлочках», которые названы во фразе сценария. */
export const textsIn = (text: string) =>
  [...text.matchAll(/«([^»]*)»/g)].map(([, shown = ""]) => shown);
