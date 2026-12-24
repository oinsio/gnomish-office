import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useStore } from "zustand";
import { systemClock } from "../shared/clock.ts";
import { Office } from "../ui/office.tsx";
import { preparePageTexts } from "../ui/page-texts.ts";
import { ConnectionStatusView } from "./connection/connection-status-view.tsx";
import { useConnectionStatus } from "./connection/connection-status-view-model.ts";
import { ConnectionStatus } from "./connection/link-transitions.ts";
import { requests } from "./connection/requests.ts";
import { type LinkState, openServerLink } from "./connection/server-link.ts";

const texts = preparePageTexts();
const { store } = openServerLink();

/** Тексты даёт `Office`, поэтому модель запускается внутри него. */
function Connection({ link }: { link: LinkState }) {
  return <ConnectionStatusView connection={useConnectionStatus(link)} />;
}

function Page() {
  const link = useStore(store);
  const { status, received } = link;
  const isConnected = status === ConnectionStatus.connected;
  return (
    <Office
      texts={texts}
      connectionStatus={<Connection link={link} />}
      received={received && { ...received, isConnected }}
      requests={requests}
      timeZone={systemClock.timeZone()}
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
