import { AlertTriangle, X } from "lucide-react";
import type { Language } from "../types";
import { pick } from "../lib/format";

interface ConfirmDialogProps {
  lang: Language;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  lang,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0C0E18] p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {danger && (
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
                <AlertTriangle className="h-4 w-4" />
              </div>
            )}
            <div>
              <h3
                id="confirm-dialog-title"
                className="font-display text-base font-semibold text-[#F4F6FB]"
              >
                {title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#98A0B8]">{message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={pick(lang, "Close dialog", "बंद करें")}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#98A0B8] hover:bg-white/5 hover:text-[#F4F6FB]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-[#F4F6FB] hover:border-white/30"
          >
            {cancelLabel || pick(lang, "Cancel", "रद्द करें")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold ${
              danger
                ? "bg-rose-500 text-white hover:bg-rose-400"
                : "bg-[#00D4FF] text-[#05050A] hover:bg-[#38DFFF]"
            }`}
          >
            {confirmLabel || pick(lang, "Confirm Delete", "हटाना सुनिश्चित करें")}
          </button>
        </div>
      </div>
    </div>
  );
}
