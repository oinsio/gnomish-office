import { useEffect, useId, useRef } from "react";
import type { FolderDialogModel } from "./folder-dialog-view-model.ts";
import "./folder-dialog-view.css";

function FolderContents({ folder }: { folder: NonNullable<FolderDialogModel["folder"]> }) {
  const { path, up, inner, emptyText } = folder;
  return (
    <>
      <p className="path">{path}</p>
      {up && (
        <button type="button" onClick={up.enter}>
          {up.text}
        </button>
      )}
      <ul>
        {inner.map((innerFolder) => (
          <li key={innerFolder.path}>
            <button type="button" onClick={innerFolder.enter}>
              {innerFolder.name}
            </button>
          </li>
        ))}
      </ul>
      {emptyText && <p className="quiet">{emptyText}</p>}
    </>
  );
}

export function FolderDialogView({ dialog }: { dialog: FolderDialogModel }) {
  const { title, folder, refusalText, hintText, choose, cancelText, close } = dialog;
  const element = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => element.current?.showModal(), []);

  /** Браузер сам возвращает фокус на кнопку, которой открыли окно. */
  const hide = () => element.current?.close();
  const hideAndChoose = () => {
    hide();
    choose.act?.();
  };

  return (
    <dialog ref={element} className="folder-dialog" aria-labelledby={titleId} onClose={close}>
      <h2 id={titleId}>{title}</h2>
      {folder && <FolderContents folder={folder} />}
      {refusalText && (
        <p role="alert" className="trouble">
          {refusalText}
        </p>
      )}
      {hintText && <p className="quiet">{hintText}</p>}
      <div className="folder-dialog-actions">
        <button type="button" className="main" disabled={!choose.act} onClick={hideAndChoose}>
          {choose.text}
        </button>
        <button type="button" onClick={hide}>
          {cancelText}
        </button>
      </div>
    </dialog>
  );
}
