import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Language } from "../types";
import { pick } from "../lib/format";

interface ClientEnquiryModalProps {
  lang: Language;
  token: string;
  onCreated: () => void;
  onClose: () => void;
}

export function ClientEnquiryModal({
  lang,
  token,
  onCreated,
  onClose,
}: ClientEnquiryModalProps) {
  const [serviceInterest, setServiceInterest] = useState("Web Application Development");
  const [budgetInr, setBudgetInr] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/client/enquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          serviceInterest,
          budgetInr: budgetInr.trim() ? Number(budgetInr) : null,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit enquiry.");
        return;
      }
      onCreated();
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-[#0C0E18] p-4 space-y-4 sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="font-display text-base font-semibold text-[#F4F6FB]">
            {pick(lang, "Submit New Service Enquiry", "नई सेवा पूछताछ भेजें")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer rounded-lg p-1 text-[#98A0B8] hover:text-[#F4F6FB]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <label className="block space-y-1 text-xs">
          <span className="text-[#98A0B8]">{pick(lang, "Service Needed *", "आवश्यक सेवा *")}</span>
          <input
            required
            value={serviceInterest}
            onChange={(e) => setServiceInterest(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="text-[#98A0B8]">{pick(lang, "Estimated Budget (INR, optional)", "अनुमानित बजट (₹, वैकल्पिक)")}</span>
          <input
            type="number"
            min={0}
            value={budgetInr}
            onChange={(e) => setBudgetInr(e.target.value)}
            placeholder="50000"
            className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="text-[#98A0B8]">{pick(lang, "Project Details *", "प्रोजेक्ट विवरण *")}</span>
          <textarea
            required
            minLength={5}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={pick(lang, "Describe goals, features, or desired timeline...", "लक्ष्य, सुविधाएँ या समय-सीमा बताएं...")}
            className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F4F6FB]"
          >
            {pick(lang, "Cancel", "रद्द करें")}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] disabled:opacity-50"
          >
            {submitting ? pick(lang, "Sending...", "भेजा जा रहा है...") : pick(lang, "Submit Enquiry", "पूछताछ भेजें")}
          </button>
        </div>
      </form>
    </div>
  );
}
