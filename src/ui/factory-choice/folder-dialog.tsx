import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { FolderRefusal, FolderView } from "../../observation/contract.ts";
import type { OfficeRequests } from "../office-requests.ts";
import "./folder-dialog.css";

type OpenedFolder = Extract<FolderView, { outcome: "opened" }>;

type FolderDialogProps = {
  isConnected: boolean;
  openFolder: OfficeRequests["openFolder"];
  onChoose: (path: string) => void;
  onClose: () => void;
};

/** Открытая папка. Если в следующую войти нельзя, прежняя остаётся вместе с причиной отказа. */
function useOpenedFolder(openFolder: OfficeRequests["openFolder"]) {
  const [folder, setFolder] = useState<OpenedFolder>();
  const [refusal, setRefusal] = useState<FolderRefusal | "noAnswer">();

  const enter = async (path?: string) => {
    const view = await openFolder(path);
    if (view.outcome === "opened") {
      setFolder(view);
      setRefusal(undefined);
    } else {
      setRefusal(view.outcome === "refused" ? view.reason : "noAnswer");
    }
  };
  return { folder, refusal, enter };
}

function FolderContents({
  folder,
  onEnter,
}: {
  folder: OpenedFolder;
  onEnter: (path: string) => void;
}) {
  const { t } = useTranslation();
  const { path, parent, folders } = folder;
  return (
    <>
      <p className="path">{path}</p>
      {parent !== null && (
        <button type="button" onClick={() => onEnter(parent)}>
          {t("folders.up")}
        </button>
      )}
      <ul>
        {folders.map((inner) => (
          <li key={inner.path}>
            <button type="button" onClick={() => onEnter(inner.path)}>
              {inner.name}
            </button>
          </li>
        ))}
      </ul>
      {folders.length === 0 && <p className="quiet">{t("folders.empty")}</p>}
    </>
  );
}

// Requirement: observation/search-places / Выбор папки на странице
/** Окно выбора папки. Браузер не сообщает странице полный путь, поэтому папки показывает приложение. */
export function FolderDialog({ isConnected, openFolder, onChoose, onClose }: FolderDialogProps) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { folder, refusal, enter } = useOpenedFolder(openFolder);

  // biome-ignore lint/correctness/useExhaustiveDependencies: домашняя папка открывается один раз вместе с окном
  useEffect(() => {
    dialog.current?.showModal();
    void enter();
  }, []);

  const choose = () => {
    if (!folder) return;
    // Браузер сам возвращает фокус на кнопку, которой открыли окно.
    dialog.current?.close();
    onChoose(folder.path);
  };

  return (
    <dialog ref={dialog} className="folder-dialog" aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>{t("folders.title")}</h2>
      {folder && <FolderContents folder={folder} onEnter={enter} />}
      {refusal && (
        <p role="alert" className="trouble">
          {t(`folders.refusal.${refusal}`)}
        </p>
      )}
      {!isConnected && <p className="quiet">{t("connection.neededForPlaces")}</p>}
      <div className="folder-dialog-actions">
        <button type="button" className="main" disabled={!folder || !isConnected} onClick={choose}>
          {t("folders.choose")}
        </button>
        <button type="button" onClick={() => dialog.current?.close()}>
          {t("folders.cancel")}
        </button>
      </div>
    </dialog>
  );
}
