import { ShieldAlert } from "lucide-react";
import type { Language } from "../types";
import { pick } from "../lib/format";

interface AccessDeniedViewProps {
  lang: Language;
  onGoClientDashboard: () => void;
  onGoHome: () => void;
}

export function AccessDeniedView({
  lang,
  onGoClientDashboard,
  onGoHome,
}: AccessDeniedViewProps) {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 sm:px-6">
      <div className="rounded-2xl border border-rose-500/30 bg-[#0C0E18] p-8 text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/10 text-rose-300">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F4F6FB]">
            {pick(lang, "Access Denied", "पहुंच अस्वीकृत")}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
            {pick(
              lang,
              "Your account is signed in with the Client role. The Master Admin Console is restricted exclusively to the agency administrator.",
              "आप क्लाइंट खाते से साइन इन हैं। मास्टर एडमिन कंसोल केवल एजेंसी प्रशासक के लिए आरक्षित है।"
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoClientDashboard}
            className="min-h-[42px] cursor-pointer rounded-lg bg-[#00D4FF] px-5 text-xs font-semibold text-[#05050A]"
          >
            {pick(lang, "Go to Client Dashboard", "क्लाइंट डैशबोर्ड पर जाएं")}
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[42px] cursor-pointer rounded-lg border border-white/20 px-5 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
          >
            {pick(lang, "Back to Home", "होम पर वापस")}
          </button>
        </div>
      </div>
    </div>
  );
}
