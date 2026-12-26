import React from "react";

interface RichTextContentProps {
  text: string;
  className?: string;
}

export function RichTextContent({ text, className = "" }: RichTextContentProps) {
  if (!text) return null;
  const hasHtmlTag = /<\/?[a-z][\s\S]*>/i.test(text);

  if (hasHtmlTag) {
    return (
      <div
        className={`prose prose-invert max-w-none text-[#98A0B8] [&>p]:mb-3 [&>ul]:list-disc [&>ul]:pl-5 [&>ol]:list-decimal [&>ol]:pl-5 ${className}`}
        dangerouslySetInnerHTML={{ __html: text }}
      />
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
