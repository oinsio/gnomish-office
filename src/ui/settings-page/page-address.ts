import { useEffect, useState } from "react";

export type PageAddress = "/" | "/settings";

const readAddress = (): PageAddress => (location.pathname === "/settings" ? "/settings" : "/");

/** Адрес открытой страницы. Переход попадает в историю, поэтому работает и кнопка «Назад» браузера. */
export function usePageAddress(): [PageAddress, (address: PageAddress) => void] {
  const [address, setAddress] = useState(readAddress);
  useEffect(() => {
    const onReturn = () => setAddress(readAddress());
    addEventListener("popstate", onReturn);
    return () => removeEventListener("popstate", onReturn);
  }, []);
  const go = (next: PageAddress) => {
    history.pushState(null, "", next);
    setAddress(next);
  };
  return [address, go];
}
