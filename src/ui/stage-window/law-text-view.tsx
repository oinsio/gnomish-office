import { lazy, Suspense } from "react";
import { TextLinkView } from "../formatted-text/text-link-view.tsx";
import type { LawTextModel, TextPiece } from "./law-text-view-model.ts";

/** Разметка показана знаками. Так текст можно прочитать, даже если библиотека не загрузилась. */
const UnformattedView = ({ text }: { text: { markdown: string } }) => <pre>{text.markdown}</pre>;

// Библиотека разметки велика, поэтому страница загружает её с первым текстом закона.
const FormattedTextView = lazy(() =>
  import("../formatted-text/formatted-text-view.tsx").then(
    (loaded) => ({ default: loaded.FormattedTextView }),
    () => ({ default: UnformattedView }),
  ),
);

const PlainTextView = ({ pieces }: { pieces: TextPiece[] }) => (
  <pre>
    {pieces.map(({ start, text, link }) =>
      link ? (
        <TextLinkView key={start} link={link}>
          {text}
        </TextLinkView>
      ) : (
        text
      ),
    )}
  </pre>
);

/** Текст закона под заголовком уровня `headingAbove`. */
export function LawTextView({ text, headingAbove }: { text: LawTextModel; headingAbove: number }) {
  const { notes, formatted, plain, reading } = text;
  return (
    <>
      {notes.map((note) => (
        <p key={note} className="law-words">
          {note}
        </p>
      ))}
      {formatted && (
        <Suspense fallback={<p>{reading}</p>}>
          <FormattedTextView text={formatted} headingAbove={headingAbove} />
        </Suspense>
      )}
      {plain && <PlainTextView pieces={plain} />}
    </>
  );
}
