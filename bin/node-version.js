// Этот файл должны понимать и старые версии Node.js, поэтому новых возможностей языка здесь нет.
export const requiredNodeVersion = 26;

/** @param {string} version Например, `24.1.0`. */
export function isNodeTooOld(version) {
  return Number(version.split(".")[0]) < requiredNodeVersion;
}
