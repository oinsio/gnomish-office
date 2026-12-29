import { createContext, type ReactNode, use } from "react";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { FormattedText, TextLink } from "./formatted-text-view-model.ts";
import { TextLinkView } from "./text-link-view.tsx";
import "./formatted-text-view.css";

type Place = {
  text: FormattedText;
  /** Уровень заголовка, под которым стоит текст. */
  headingAbove: number;
};

const PlaceContext = createContext<Place | undefined>(undefined);
/** Ссылка внутри ссылки на странице невозможна. */
const InsideLink = createContext(false);

function usePlace(): Place {
  const place = use(PlaceContext);
  if (!place) throw new Error("Часть оформленного текста показана отдельно от него");
  return place;
}

const lowestHeading = 6;

/** Заголовок текста. Он всегда ниже того заголовка, под которым стоит текст. */
function TextHeading({ node, children }: { children?: ReactNode } & ExtraProps) {
  const { headingAbove } = usePlace();
  /** Например: h2 */
  const tag = node?.tagName ?? "h1";
  const depth = Number(tag.slice(1));
  const Heading = `h${Math.min(headingAbove + depth, lowestHeading)}` as "h6";
  return <Heading className={`text-${tag}`}>{children}</Heading>;
}

const Linked = ({ link, children }: { link: TextLink; children: ReactNode }) => (
  <InsideLink value={true}>
    <TextLinkView link={link}>{children}</TextLinkView>
  </InsideLink>
);

/** Подпись и адрес обычным текстом. */
const captionWithAddress = (caption: ReactNode, address: string) => (
  <>
    {caption}
    {caption && ": "}
    {address}
  </>
);

// Requirement: ui/formatted-text / Что оформляется
// Requirement: ui/formatted-text / Текст не может навредить
/** Чем на странице становятся части текста. Остальные части это обычные элементы без адресов. */
const components: Components = {
  h1: TextHeading,
  h2: TextHeading,
  h3: TextHeading,
  h4: TextHeading,
  h5: TextHeading,
  h6: TextHeading,
  a: function LinkInText({ href = "", children }) {
    const link = usePlace().text.findLink(href);
    return link ? <Linked link={link}>{children}</Linked> : captionWithAddress(children, href);
  },
  img: ({ alt, src }) => captionWithAddress(alt, String(src ?? "")),
  code: function CodeInText({ children }) {
    const isInsideLink = use(InsideLink);
    const link = usePlace().text.findFile(String(children));
    const code = <code>{children}</code>;
    return link && !isInsideLink ? <Linked link={link}>{code}</Linked> : code;
  },
  // Отметка в списке дел. Поле ввода здесь обещало бы, что её можно поменять.
  input: ({ checked }) => (checked ? "☑" : "☐"),
  table: ({ children }) => (
    <div className="text-table">
      <table>{children}</table>
    </div>
  ),
};

/** Адрес не меняется, потому что опасная ссылка всё равно показана текстом. */
const keepAddress = (address: string) => address;

export function FormattedTextView({ text, headingAbove }: Place) {
  return (
    <PlaceContext value={{ text, headingAbove }}>
      <div className="formatted-text">
        <Markdown remarkPlugins={[remarkGfm]} components={components} urlTransform={keepAddress}>
          {text.markdown}
        </Markdown>
      </div>
    </PlaceContext>
  );
}
