import { useEffect, useRef } from "react";
import { LawTextView } from "./law-text-view.tsx";
import type { OpenedFileModel } from "./opened-file-view-model.ts";
import "./opened-file-view.css";

const pathLevel = 3;

/** Файл, который человек открыл по ссылке. Он стоит на месте разделов. */
export function OpenedFileView({ file }: { file: OpenedFileModel }) {
  const { path, back, outsideLaw, text } = file;
  const backButton = useRef<HTMLButtonElement>(null);
  // Ссылки, на которой стоял выбор, больше нет. Без этого он ушёл бы из окна, а файл открылся бы с середины.
  // biome-ignore lint/correctness/useExhaustiveDependencies: выбор переходит на кнопку с каждым новым файлом
  useEffect(() => backButton.current?.focus(), [path]);
  return (
    <section className="opened-file" aria-label={path}>
      <button type="button" ref={backButton} onClick={back.act}>
        {back.text}
      </button>
      <h3>{path}</h3>
      {outsideLaw && <p className="outside-law">{outsideLaw}</p>}
      <LawTextView text={text} headingAbove={pathLevel} />
    </section>
  );
}
