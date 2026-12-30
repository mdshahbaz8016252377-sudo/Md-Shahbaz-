import React from "react";
import { safeHref } from "../lib/format";

interface RichTextContentProps {
  text: string;
  className?: string;
}

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "code",
  "pre",
  "hr",
  "span",
  "a",
  "div",
]);

const DROP_ENTIRELY_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "noscript",
  "template",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "meta",
  "link",
  "base",
]);

function renderSafeNode(node: Node, key: string): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (DROP_ENTIRELY_TAGS.has(tag)) {
    return null;
  }

  const children = Array.from(el.childNodes).map((child, idx) =>
    renderSafeNode(child, `${key}-${idx}`)
  );

  if (!ALLOWED_TAGS.has(tag)) {
    return <React.Fragment key={key}>{children}</React.Fragment>;
  }

  switch (tag) {
    case "br":
      return <br key={key} />;
    case "hr":
      return <hr key={key} className="my-4 border-white/15" />;
    case "a": {
      const href = safeHref(el.getAttribute("href") || "");
      if (!href) {
        return <span key={key}>{children}</span>;
      }
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#00D4FF] underline underline-offset-2 hover:text-[#66E5FF]"
        >
          {children}
        </a>
      );
    }
    case "p":
      return (
        <p key={key} className="mb-3 leading-relaxed last:mb-0">
          {children}
        </p>
      );
    case "ul":
      return (
        <ul key={key} className="mb-3 list-disc space-y-1 pl-5">
          {children}
        </ul>
      );
    case "ol":
      return (
        <ol key={key} className="mb-3 list-decimal space-y-1 pl-5">
          {children}
        </ol>
      );
    case "li":
      return (
        <li key={key} className="leading-relaxed">
          {children}
        </li>
      );
    case "h2":
      return (
        <h2 key={key} className="font-display mt-5 mb-2 text-xl font-bold text-[#F4F6FB]">
          {children}
        </h2>
      );
    case "h3":
      return (
        <h3 key={key} className="font-display mt-4 mb-2 text-lg font-semibold text-[#F4F6FB]">
          {children}
        </h3>
      );
    case "h4":
      return (
        <h4 key={key} className="font-display mt-3 mb-1.5 text-base font-semibold text-[#F4F6FB]">
          {children}
        </h4>
      );
    case "blockquote":
      return (
        <blockquote
          key={key}
          className="my-3 border-l-2 border-[#00D4FF]/60 pl-4 italic text-[#C5CCE0]"
        >
          {children}
        </blockquote>
      );
    case "code":
      return (
        <code
          key={key}
          className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.9em] text-[#E2E8F0]"
        >
          {children}
        </code>
      );
    case "pre":
      return (
        <pre
          key={key}
          className="my-3 overflow-x-auto rounded-lg border border-white/10 bg-[#05050A] p-3 font-mono text-xs text-[#E2E8F0]"
        >
          {children}
        </pre>
      );
    case "strong":
    case "b":
      return (
        <strong key={key} className="font-semibold text-[#F4F6FB]">
          {children}
        </strong>
      );
    case "em":
    case "i":
      return <em key={key}>{children}</em>;
    case "u":
      return <u key={key}>{children}</u>;
    case "s":
      return <s key={key}>{children}</s>;
    case "span":
      return <span key={key}>{children}</span>;
    case "div":
      return <div key={key}>{children}</div>;
    default:
      return <React.Fragment key={key}>{children}</React.Fragment>;
  }
}

export function RichTextContent({ text, className = "" }: RichTextContentProps) {
  if (!text) return null;
  const hasHtmlTag = /<\/?[a-z][\s\S]*>/i.test(text);

  if (hasHtmlTag && typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(text, "text/html");
    const nodes = Array.from(doc.body.childNodes).map((child, idx) =>
      renderSafeNode(child, `rt-${idx}`)
    );
    return (
      <div className={`prose prose-invert max-w-none text-[#98A0B8] ${className}`}>
        {nodes}
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      {text.split(/\n\n+/).map((para, i) => (
        <p key={i} className="leading-relaxed">
          {para}
        </p>
      ))}
    </div>
  );
}
