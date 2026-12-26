import React from "react";

interface RichTextEditorProps {
  value: string;
  onChange: (val: string) => void;
  label?: string;
  required?: boolean;
  placeholder?: string;
  rows?: number;
  className?: string;
}

export function RichTextEditor({
  value,
  onChange,
  label,
  required,
  placeholder = "",
  rows = 5,
  className = "",
}: RichTextEditorProps) {
  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-[11px] font-medium text-[#98A0B8]">
          {label} {required && <span className="text-rose-400">*</span>}
        </label>
      )}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/15 bg-[#080A12] px-2 py-1.5 text-xs text-[#98A0B8]">
        <button
          type="button"
          onClick={() => onChange(value + " **Bold Text** ")}
          className="cursor-pointer rounded px-2 py-1 hover:bg-white/10 hover:text-white"
          title="Bold"
        >
          <b>B</b>
        </button>
        <button
          type="button"
          onClick={() => onChange(value + " *Italic Text* ")}
          className="cursor-pointer rounded px-2 py-1 italic hover:bg-white/10 hover:text-white"
          title="Italic"
        >
          <i>I</i>
        </button>
        <button
          type="button"
          onClick={() => onChange(value + "\n\n### Heading\n\n")}
          className="cursor-pointer rounded px-2 py-1 font-semibold hover:bg-white/10 hover:text-white"
          title="Heading"
        >
          H3
        </button>
        <button
          type="button"
          onClick={() => onChange(value + "\n- List item 1\n- List item 2\n")}
          className="cursor-pointer rounded px-2 py-1 hover:bg-white/10 hover:text-white"
          title="List"
        >
          Bullet List
        </button>
      </div>
      <textarea
        rows={rows}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] placeholder-[#98A0B8] focus:border-[#00D4FF] focus:outline-none ${className}`}
      />
    </div>
  );
}
