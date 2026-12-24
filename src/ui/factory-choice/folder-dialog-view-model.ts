import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FolderOutcome,
  type FolderRefusal,
  type OpenedFolder,
} from "../../observation/contract.ts";
import { noAnswer, type OfficeRequests } from "../office-requests.ts";

type FolderDialogSettings = {
  isConnected: boolean;
  openFolder: OfficeRequests["openFolder"];
  onChoose: (path: string) => void;
};

export type FolderDialogModel = {
  title: string;
  /** Открытая папка. Её нет, пока приложение не ответило. */
  folder:
    | {
        path: string;
        /** Выше корня диска подняться нельзя. */
        up: { text: string; enter: () => void } | undefined;
        inner: { path: string; name: string; enter: () => void }[];
        emptyText: string | undefined;
      }
    | undefined;
  refusalText: string | undefined;
  hintText: string | undefined;
  /** Действия нет, пока папка не открыта или пропала связь. */
  choose: { text: string; act: (() => void) | undefined };
  cancelText: string;
  close: () => void;
};

/** Открытая папка. Если в следующую войти нельзя, прежняя остаётся вместе с причиной отказа. */
function useOpenedFolder(openFolder: OfficeRequests["openFolder"]) {
  const [folder, setFolder] = useState<OpenedFolder>();
  const [refusal, setRefusal] = useState<FolderRefusal | typeof noAnswer>();
  const lastRequest = useRef<ReturnType<typeof openFolder>>(undefined);

  const enter = async (path?: string) => {
    const request = openFolder(path);
    lastRequest.current = request;
    const view = await request;
    // Человек мог войти в другую папку, не дождавшись этой. Тогда этот ответ уже не нужен.
    if (request !== lastRequest.current) return;
    if (view.outcome === FolderOutcome.opened) {
      setFolder(view);
      setRefusal(undefined);
    } else {
      setRefusal(view.outcome === FolderOutcome.refused ? view.reason : noAnswer);
    }
  };
  const startFromHome = () => {
    setFolder(undefined);
    setRefusal(undefined);
    void enter();
  };
  return { folder, refusal, enter, startFromHome };
}

// Requirement: observation/search-places / Выбор папки на странице
/** Выбор папки. Браузер не сообщает странице полный путь, поэтому папки показывает приложение. */
export function useFolderDialog(settings: FolderDialogSettings): {
  open: () => void;
  dialog: FolderDialogModel | undefined;
} {
  const { isConnected, openFolder, onChoose } = settings;
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { folder, refusal, enter, startFromHome } = useOpenedFolder(openFolder);

  const open = () => {
    setIsOpen(true);
    startFromHome();
  };
  if (!isOpen) return { open, dialog: undefined };

  const parent = folder?.parent;
  return {
    open,
    dialog: {
      title: t("folders.title"),
      folder: folder && {
        path: folder.path,
        up: parent ? { text: t("folders.up"), enter: () => void enter(parent) } : undefined,
        inner: folder.folders.map(({ path, name }) => ({
          path,
          name,
          enter: () => void enter(path),
        })),
        emptyText: folder.folders.length === 0 ? t("folders.empty") : undefined,
      },
      refusalText: refusal && t(`folders.refusal.${refusal}`),
      hintText: isConnected ? undefined : t("connection.neededForPlaces"),
      choose: {
        text: t("folders.choose"),
        act: folder && isConnected ? () => onChoose(folder.path) : undefined,
      },
      cancelText: t("folders.cancel"),
      close: () => setIsOpen(false),
    },
  };
}
