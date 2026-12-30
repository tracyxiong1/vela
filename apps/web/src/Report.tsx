import { memo } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
export default memo(function Report({ value }: { value: string }) {
  return (
    <article>
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          img: () => null,
          a: ({ href, children }) =>
            href?.startsWith("https://") ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <>{children}</>
            ),
          table: ({ children }) => (
            <div className="table-wrap" tabIndex={0}>
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {value}
      </Markdown>
    </article>
  );
});
