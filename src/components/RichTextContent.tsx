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

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const tokenKey = `${keyPrefix}-${idx++}`;
    if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={tokenKey}
          className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.9em] text-[#E2E8F0]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={tokenKey} className="font-semibold text-[#F4F6FB]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={tokenKey}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const href = safeHref(linkMatch[2].trim());
        if (href) {
          parts.push(
            <a
              key={tokenKey}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#00D4FF] underline underline-offset-2 hover:text-[#66E5FF]"
            >
              {linkMatch[1]}
            </a>
          );
        } else {
          parts.push(linkMatch[1]);
        }
      } else {
        parts.push(token);
      }
    }
    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderMarkdownBlocks(text: string): React.ReactNode[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockIdx = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre
          key={`md-${blockIdx++}`}
          className="my-3 overflow-x-auto rounded-lg border border-white/10 bg-[#05050A] p-3 font-mono text-xs text-[#E2E8F0]"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={`md-${blockIdx++}`} className="my-4 border-white/15" />);
      i += 1;
      continue;
    }

    if (trimmed.startsWith("#### ")) {
      blocks.push(
        <h4 key={`md-${blockIdx++}`} className="font-display mt-3 mb-1.5 text-base font-semibold text-[#F4F6FB]">
          {renderInlineMarkdown(trimmed.slice(5), `h4-${blockIdx}`)}
        </h4>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3 key={`md-${blockIdx++}`} className="font-display mt-4 mb-2 text-lg font-semibold text-[#F4F6FB]">
          {renderInlineMarkdown(trimmed.slice(4), `h3-${blockIdx}`)}
        </h3>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2 key={`md-${blockIdx++}`} className="font-display mt-5 mb-2 text-xl font-bold text-[#F4F6FB]">
          {renderInlineMarkdown(trimmed.slice(3), `h2-${blockIdx}`)}
        </h2>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`md-${blockIdx++}`}
          className="my-3 border-l-2 border-[#00D4FF]/60 pl-4 italic text-[#C5CCE0]"
        >
          {renderInlineMarkdown(quoteLines.join(" "), `bq-${blockIdx}`)}
        </blockquote>
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      const listKey = `ul-${blockIdx++}`;
      blocks.push(
        <ul key={listKey} className="mb-3 list-disc space-y-1 pl-5">
          {items.map((item, liIdx) => (
            <li key={`${listKey}-${liIdx}`} className="leading-relaxed">
              {renderInlineMarkdown(item, `${listKey}-i${liIdx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      const listKey = `ol-${blockIdx++}`;
      blocks.push(
        <ol key={listKey} className="mb-3 list-decimal space-y-1 pl-5">
          {items.map((item, liIdx) => (
            <li key={`${listKey}-${liIdx}`} className="leading-relaxed">
              {renderInlineMarkdown(item, `${listKey}-i${liIdx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{2,4}\s+|[-*]\s+|\d+\.\s+|>\s+|```|---+$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      const pKey = `p-${blockIdx++}`;
      blocks.push(
        <p key={pKey} className="mb-3 leading-relaxed last:mb-0">
          {renderInlineMarkdown(paraLines.join(" "), pKey)}
        </p>
      );
    }
  }

  return blocks;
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
    <div className={`space-y-3 text-[#98A0B8] ${className}`}>
      {renderMarkdownBlocks(text)}
    </div>
  );
}
