import { useEffect, useState } from "react";
import { PageAddress } from "./page-addresses.ts";

const returned = "popstate" satisfies keyof WindowEventMap;

const readAddress = (): PageAddress =>
  location.pathname === PageAddress.settings ? PageAddress.settings : PageAddress.main;

/** Адрес открытой страницы. Переход попадает в историю, поэтому работает и кнопка «Назад» браузера. */
export function usePageAddress(): [PageAddress, (address: PageAddress) => void] {
  const [address, setAddress] = useState(readAddress);
  useEffect(() => {
    const onReturn = () => setAddress(readAddress());
    addEventListener(returned, onReturn);
    return () => removeEventListener(returned, onReturn);
  }, []);
  const go = (next: PageAddress) => {
    history.pushState(null, "", next);
    setAddress(next);
  };
  return [address, go];
}
