import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useStore } from "zustand";
import { systemClock } from "../shared/clock.ts";
import { Office } from "../ui/office.tsx";
import { preparePageTexts } from "../ui/page-texts.ts";
import { type ConnectionState, openConnection } from "./connection/connection.ts";
import { ConnectionStatusView } from "./connection/connection-status-view.tsx";
import { useConnectionStatus } from "./connection/connection-status-view-model.ts";
import { ConnectionStatus } from "./connection/connection-transitions.ts";
import { requests } from "./connection/requests.ts";

const texts = preparePageTexts();
const { store } = openConnection();

/** Тексты даёт `Office`, поэтому модель запускается внутри него. */
function ConnectionArea({ connection }: { connection: ConnectionState }) {
  return <ConnectionStatusView connection={useConnectionStatus(connection)} />;
}

function Page() {
  const connection = useStore(store);
  const { status, received } = connection;
  const isConnected = status === ConnectionStatus.connected;
  return (
    <Office
      texts={texts}
      connectionStatus={<ConnectionArea connection={connection} />}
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
