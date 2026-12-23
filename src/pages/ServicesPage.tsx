import { ArrowRight } from "lucide-react";
import type { CmsSection, Language, ServiceItem } from "../types";
import { formatINR, getSectionByKey, pick } from "../lib/format";
import type { AppRoute } from "../components/Navbar";

interface ServicesPageProps {
  lang: Language;
  sections: CmsSection[];
  services: ServiceItem[];
  onNavigate: (route: AppRoute) => void;
  onSelectService: (serviceName: string) => void;
}

export function ServicesPage({
  lang,
  sections,
  services,
  onNavigate,
  onSelectService,
}: ServicesPageProps) {
  const header = getSectionByKey(sections, "services_header");
  const stackSec = getSectionByKey(sections, "tech_stack_matrix");
  const supportSec = getSectionByKey(sections, "maintenance_support");
  const bilingualSec = getSectionByKey(sections, "bilingual_seo_standards");

  const stacks = [
    { area: pick(lang, "Interface", "इंटरफ़ेस"), tools: "React · TypeScript · Tailwind CSS" },
    { area: pick(lang, "Backend API", "बैकएंड API"), tools: "Node.js · Express · Zod" },
    { area: pick(lang, "Database", "डेटाबेस"), tools: "File JSON Store / SQLite / PostgreSQL (Neon Free)" },
    { area: pick(lang, "Security", "सुरक्षा"), tools: "scrypt hashing · Bearer sessions · RBAC" },
    { area: pick(lang, "AI Assistant", "AI असिस्टेंट"), tools: "Gemini Interactions API (server-side) + FAQ KB" },
    { area: pick(lang, "Billing", "बिलिंग"), tools: "GST-ready INR Invoices · Manual UPI Verification" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#00D4FF]">
          {pick(lang, header?.subtitleEn || "", header?.subtitleHi || "")}
        </p>
        <h1
          className="font-display mt-3 font-bold tracking-tight text-[#F4F6FB]"
          style={{ fontSize: "clamp(2rem, 3.8vw, 3.25rem)" }}
        >
          {pick(lang, header?.titleEn || "Services", header?.titleHi || "सेवाएं")}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#98A0B8]">
          {pick(lang, header?.bodyEn || "", header?.bodyHi || "")}
        </p>
      </div>

      <div className="mt-14 grid gap-6 md:grid-cols-2">
        {services.map((srv, idx) => (
          <div
            key={srv.id}
            className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0C0E18] p-7"
          >
            <div>
              <div className="flex items-center justify-between gap-4 text-xs text-[#98A0B8]">
                <span className="font-mono tabular-nums text-[#00D4FF]">
                  {String(idx + 1).padStart(2, "0")}.
                </span>
                <span>{pick(lang, srv.timelineLabelEn, srv.timelineLabelHi)}</span>
              </div>
              <h2 className="font-display mt-3 text-xl font-semibold text-[#F4F6FB]">
                {pick(lang, srv.titleEn, srv.titleHi)}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#98A0B8]">
                {pick(lang, srv.summaryEn, srv.summaryHi)}
              </p>

              <ul className="mt-6 space-y-2 border-t border-white/10 pt-5 text-sm text-[#F4F6FB]/85">
                {(lang === "hi" ? srv.deliverablesHi : srv.deliverablesEn).map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex items-center justify-between gap-4 border-t border-white/10 pt-5">
              <div>
                <p className="text-[11px] text-[#98A0B8]">
                  {pick(lang, "Starting from (placeholder)", "प्रारंभिक (प्लेसहोल्डर)")}
                </p>
                <p className="font-mono text-lg font-bold tabular-nums text-[#F4F6FB]">
                  {formatINR(srv.startingPriceInr)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectService(srv.titleEn);
                  onNavigate("contact");
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
              >
                {pick(lang, "Enquire", "पूछताछ करें")}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {(!stackSec || stackSec.isVisible) && (
        <section className="mt-20 border-t border-white/10 pt-14">
          <h2 className="font-display text-2xl font-bold text-[#F4F6FB]">
            {pick(lang, stackSec?.titleEn || "", stackSec?.titleHi || "")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#98A0B8]">
            {pick(lang, stackSec?.bodyEn || "", stackSec?.bodyHi || "")}
          </p>

          <div className="mt-8 grid gap-x-8 divide-y divide-white/10 border-t border-b border-white/10 sm:grid-cols-2">
            {stacks.map((row) => (
              <div key={row.area} className="flex items-center justify-between gap-4 py-4 text-sm">
                <span className="font-medium text-[#F4F6FB]">{row.area}</span>
                <span className="text-right font-mono text-xs text-[#98A0B8]">{row.tools}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-16 grid gap-6 md:grid-cols-2">
        {(!supportSec || supportSec.isVisible) && (
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6">
            <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
              {pick(lang, supportSec?.titleEn || "", supportSec?.titleHi || "")}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
              {pick(lang, supportSec?.bodyEn || "", supportSec?.bodyHi || "")}
            </p>
          </div>
        )}
        {(!bilingualSec || bilingualSec.isVisible) && (
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6">
            <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
              {pick(lang, bilingualSec?.titleEn || "", bilingualSec?.titleHi || "")}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
              {pick(lang, bilingualSec?.bodyEn || "", bilingualSec?.bodyHi || "")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
