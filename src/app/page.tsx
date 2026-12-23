import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useStore } from "zustand";
import { Office } from "../ui/office.tsx";
import { preparePageTexts } from "../ui/page-texts.ts";
import { ConnectionStatus } from "./connection/connection-status.tsx";
import { requests } from "./connection/requests.ts";
import { openServerLink } from "./connection/server-link.ts";

const texts = preparePageTexts();
const { store } = openServerLink();

function Page() {
  const { status, list, receivedAt } = useStore(store);
  return (
    <Office
      texts={texts}
      connectionStatus={<ConnectionStatus status={status} />}
      isConnected={status === "connected"}
      list={list}
      receivedAt={receivedAt}
      requests={requests}
    />
  );
}

const root = document.getElementById("page");
if (!root) throw new Error("На странице нет места с именем page");
createRoot(root).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
