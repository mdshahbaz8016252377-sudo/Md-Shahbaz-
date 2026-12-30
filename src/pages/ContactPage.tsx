import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  Navigation,
  Phone,
} from "lucide-react";
import type { CmsSection, Language, ServiceItem, SiteSetting } from "../types";
import {
  formatINR,
  getSectionByKey,
  getSettingValue,
  pick,
  safeHref,
  safeTelHref,
  safeWhatsAppHref,
} from "../lib/format";
import { getContactFormLabels } from "../lib/siteBlocks";
import { getSectionStyleProps } from "../lib/sectionStyle";
import { RichTextContent } from "../components/RichTextContent";
import type { AppRoute } from "../components/Navbar";
import {
  CmsCustomSectionCard,
  SectionMediaBlock,
  hasSectionMedia,
} from "../components/SectionMediaBlock";

interface ContactPageProps {
  lang: Language;
  settings: SiteSetting[];
  sections: CmsSection[];
  services: ServiceItem[];
  prefillService: string;
  prefillBudget: number | null;
  authToken: string;
  userDefaults: { name: string; email: string; phone: string; company: string } | null;
  onNavigate?: (route: AppRoute) => void;
  onOpenCustomPage?: (slug: string) => void;
  onOpenBlogPost?: (slug: string) => void;
}

export function ContactPage({
  lang,
  settings,
  sections,
  services,
  prefillService,
  prefillBudget,
  authToken,
  userDefaults,
  onNavigate,
  onOpenCustomPage,
  onOpenBlogPost,
}: ContactPageProps) {
  const header = getSectionByKey(sections, "contact_header");
  const channels = getSectionByKey(sections, "contact_channels");
  const formLabels = getContactFormLabels(settings);

  const [name, setName] = useState(userDefaults?.name || "");
  const [email, setEmail] = useState(userDefaults?.email || "");
  const [phone, setPhone] = useState(userDefaults?.phone || "");
  const [company, setCompany] = useState(userDefaults?.company || "");
  const [serviceInterest, setServiceInterest] = useState(
    prefillService || services[0]?.titleEn || "Custom Web Applications"
  );
  const [budgetInr, setBudgetInr] = useState(
    prefillBudget ? String(prefillBudget) : ""
  );
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedId, setSubmittedId] = useState("");

  useEffect(() => {
    if (prefillService) setServiceInterest(prefillService);
    if (prefillBudget) setBudgetInr(String(prefillBudget));
  }, [prefillService, prefillBudget]);

  useEffect(() => {
    if (!userDefaults) return;
    setName((prev) => prev || userDefaults.name);
    setEmail((prev) => prev || userDefaults.email);
    setPhone((prev) => prev || userDefaults.phone);
    setCompany((prev) => prev || userDefaults.company);
  }, [userDefaults]);

  const emailVal = getSettingValue(settings, "contact_email", lang, "Mdshahbaz8016252377@gmail.com");
  const phoneVal = getSettingValue(settings, "contact_phone", lang, "+91 8016252377");
  const waVal = getSettingValue(settings, "whatsapp_number", lang, "+91 8016252377");
  const instagramVal = getSettingValue(
    settings,
    "social_instagram",
    lang,
    "https://www.instagram.com/shahbazcontentstudio?evlk=MWZsejE4ZDQ0aDUybg=="
  );
  const linkedinVal = getSettingValue(
    settings,
    "social_linkedin",
    lang,
    "https://www.linkedin.com/in/mohammad-shahbaz-847184236/"
  );
  const addressVal = getSettingValue(
    settings,
    "business_address",
    lang,
    "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal – 713325, India."
  );
  const mapsLocation = getSettingValue(
    settings,
    "maps_location",
    lang,
    "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal 713325, India"
  );
  const hoursVal = getSettingValue(settings, "business_hours", lang);

  const telHref = safeTelHref(phoneVal);
  const whatsappHref = safeWhatsAppHref(waVal);
  const instagramHref = safeHref(instagramVal);
  const linkedinHref = safeHref(linkedinVal);
  const encodedMapsQuery = encodeURIComponent(mapsLocation);
  const mapsEmbedUrl = `https://maps.google.com/maps?q=${encodedMapsQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodedMapsQuery}`;
  const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodedMapsQuery}`;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmittedId("");
    setSubmitting(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const parsedBudget = budgetInr.trim() ? Number(budgetInr.replace(/\D/g, "")) : null;
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers,
        body: JSON.stringify({
          name,
          email,
          phone,
          company,
          serviceInterest,
          budgetInr: Number.isFinite(parsedBudget) ? parsedBudget : null,
          message,
          source: "CONTACT_FORM",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit enquiry.");
        return;
      }
      setSubmittedId(data.enquiry?.id || "ok");
      setMessage("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const headerStyles = getSectionStyleProps(header, { defaultPad: "" });
  const channelStyles = getSectionStyleProps(channels, { defaultPad: "p-6 sm:p-8" });
  const showChannels = !channels || channels.isVisible;

  const blocks: Array<{ id: string; sortOrder: number; node: ReactNode }> = [];

  if (!header || header.isVisible) {
    const headerHasMedia = hasSectionMedia(header);
    const headerVariant = header?.layoutVariant || "default";
    const isSplit =
      headerHasMedia &&
      (headerVariant === "split-left" || headerVariant === "split-right");
    const headerText = (
      <div
        className={
          isSplit
            ? ""
            : headerVariant === "centered"
              ? "mx-auto max-w-3xl text-center"
              : "max-w-3xl"
        }
      >
        <p
          className="text-xs font-medium text-[#00D4FF]"
          style={headerStyles.accentTextStyle}
        >
          {pick(lang, header?.subtitleEn || "", header?.subtitleHi || "")}
        </p>
        <h1
          className="font-display mt-3 font-bold tracking-tight text-[#F4F6FB]"
          style={{ fontSize: "clamp(2rem, 3.8vw, 3.25rem)" }}
        >
          {pick(lang, header?.titleEn || "Contact Us", header?.titleHi || "संपर्क करें")}
        </h1>
        <RichTextContent
          text={pick(lang, header?.bodyEn || "", header?.bodyHi || "")}
          className="mt-4 text-base leading-relaxed text-[#98A0B8]"
        />
      </div>
    );
    const headerMedia = (
      <SectionMediaBlock
        bannerUrl={header?.bannerUrl}
        imageUrl={header?.imageUrl}
        videoUrl={header?.videoUrl}
        alt={pick(lang, header?.titleEn || "Contact Us", header?.titleHi || "संपर्क करें")}
        className={isSplit ? "" : "mt-8"}
      />
    );

    blocks.push({
      id: "contact_header",
      sortOrder: header?.sortOrder ?? 26,
      node: (
        <section
          key="contact_header"
          className={`${headerStyles.safeBgColor ? `rounded-2xl border p-6 sm:p-8 ${headerStyles.borderClass}` : ""} ${headerStyles.animClass}`}
          style={headerStyles.sectionStyle}
        >
          {isSplit ? (
            <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
              {headerVariant === "split-left" ? (
                <>
                  {headerMedia}
                  {headerText}
                </>
              ) : (
                <>
                  {headerText}
                  {headerMedia}
                </>
              )}
            </div>
          ) : (
            <>
              {headerVariant === "banner" && headerHasMedia && (
                <SectionMediaBlock
                  bannerUrl={header?.bannerUrl}
                  imageUrl={header?.imageUrl}
                  videoUrl={header?.videoUrl}
                  alt={pick(lang, header?.titleEn || "Contact Us", header?.titleHi || "संपर्क करें")}
                  className="mb-8"
                />
              )}
              {headerText}
              {headerVariant !== "banner" && headerMedia}
            </>
          )}
        </section>
      ),
    });
  }

  blocks.push({
    id: "contact_form_and_channels",
    sortOrder: channels?.sortOrder ?? 27,
    node: (
      <div key="contact_form_and_channels" className="grid gap-10 lg:grid-cols-12">
        <div
          className={`${
            showChannels ? "lg:col-span-7" : "lg:col-span-12"
          } rounded-2xl border border-white/10 bg-[#0C0E18] p-6 sm:p-8`}
        >
          {submittedId ? (
            <div className="space-y-4 py-8">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              <h2 className="font-display text-2xl font-bold text-[#F4F6FB]">
                {pick(lang, "Enquiry Saved to CRM", "पूछताछ CRM में सुरक्षित हो गई")}
              </h2>
              <p className="text-sm text-[#98A0B8]">
                {pick(
                  lang,
                  `Reference ID: ${submittedId}. MD SHAHBAZ can review and follow up directly from the Master Admin Dashboard.`,
                  `संदर्भ आईडी: ${submittedId}। मो. शहबाज़ मास्टर एडमिन डैशबोर्ड से समीक्षा कर संपर्क करेंगे।`
                )}
              </p>
              <button
                type="button"
                onClick={() => setSubmittedId("")}
                className="cursor-pointer rounded-lg border border-white/20 px-4 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                {pick(lang, "Submit Another Enquiry", "एक और पूछताछ भेजें")}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#F4F6FB]">
                    {pick(lang, formLabels.nameLabelEn, formLabels.nameLabelHi)}
                  </span>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#F4F6FB]">
                    {pick(lang, formLabels.emailLabelEn, formLabels.emailLabelHi)}
                  </span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#F4F6FB]">
                    {pick(lang, formLabels.phoneLabelEn, formLabels.phoneLabelHi)}
                  </span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#F4F6FB]">
                    {pick(lang, formLabels.companyLabelEn, formLabels.companyLabelHi)}
                  </span>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#F4F6FB]">
                    {pick(lang, formLabels.serviceLabelEn, formLabels.serviceLabelHi)}
                  </span>
                  <input
                    type="text"
                    value={serviceInterest}
                    onChange={(e) => setServiceInterest(e.target.value)}
                    list="service-options"
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                  />
                  <datalist id="service-options">
                    {services.map((s) => (
                      <option key={s.id} value={s.titleEn} />
                    ))}
                  </datalist>
                </label>

                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#F4F6FB]">
                    {pick(lang, formLabels.budgetLabelEn, formLabels.budgetLabelHi)}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={budgetInr}
                    onChange={(e) => setBudgetInr(e.target.value)}
                    placeholder={formatINR(25000)}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-xs">
                <span className="text-[#F4F6FB]">
                  {pick(lang, formLabels.briefLabelEn, formLabels.briefLabelHi)}
                </span>
                <textarea
                  required
                  minLength={8}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={pick(
                    lang,
                    formLabels.briefPlaceholderEn,
                    formLabels.briefPlaceholderHi
                  )}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] w-full cursor-pointer rounded-lg bg-[#00D4FF] px-6 text-sm font-semibold text-[#05050A] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {submitting
                  ? pick(lang, "Submitting...", "भेजा जा रहा है...")
                  : pick(lang, formLabels.submitLabelEn, formLabels.submitLabelHi)}
              </button>
            </form>
          )}
        </div>

        {showChannels && (
          <div className="lg:col-span-5 space-y-6">
            <div
              className={`rounded-2xl border bg-[#0C0E18] space-y-6 ${channelStyles.borderClass} ${channelStyles.padClass} ${channelStyles.animClass}`}
              style={channelStyles.sectionStyle}
            >
              <div>
                <h2 className="font-display text-xl font-semibold text-[#F4F6FB]">
                  {pick(
                    lang,
                    channels?.titleEn || "Direct Contact Channels",
                    channels?.titleHi || "सीधे संपर्क माध्यम"
                  )}
                </h2>
                <RichTextContent
                  text={pick(lang, channels?.bodyEn || "", channels?.bodyHi || "")}
                  className="mt-1.5 text-xs text-[#98A0B8]"
                />
                <SectionMediaBlock
                  bannerUrl={channels?.bannerUrl}
                  imageUrl={channels?.imageUrl}
                  videoUrl={channels?.videoUrl}
                  alt={pick(
                    lang,
                    channels?.titleEn || "Direct Contact Channels",
                    channels?.titleHi || "सीधे संपर्क माध्यम"
                  )}
                  compact
                  className="mt-4"
                />
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                  <div>
                    <p className="text-xs text-[#98A0B8]">{pick(lang, "Email", "ईमेल")}</p>
                    <a
                      href={`mailto:${emailVal}`}
                      className="text-[#F4F6FB] hover:text-[#00D4FF] break-all transition-colors"
                    >
                      {emailVal}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                  <div>
                    <p className="text-xs text-[#98A0B8]">{pick(lang, "Phone", "फ़ोन")}</p>
                    {telHref ? (
                      <a
                        href={telHref}
                        className="font-mono tabular-nums text-[#F4F6FB] hover:text-[#00D4FF] transition-colors"
                      >
                        {phoneVal}
                      </a>
                    ) : (
                      <p className="font-mono tabular-nums text-[#F4F6FB]">{phoneVal}</p>
                    )}
                  </div>
                </div>
                {instagramHref && (
                  <div className="flex items-start gap-3">
                    <Instagram className="mt-0.5 h-4 w-4 shrink-0 text-[#C4B5FD]" />
                    <div>
                      <p className="text-xs text-[#98A0B8]">Instagram</p>
                      <a
                        href={instagramHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#F4F6FB] hover:text-[#C4B5FD] transition-colors"
                      >
                        @shahbazcontentstudio
                        <ExternalLink className="h-3 w-3 opacity-75" />
                      </a>
                    </div>
                  </div>
                )}
                {linkedinHref && (
                  <div className="flex items-start gap-3">
                    <Linkedin className="mt-0.5 h-4 w-4 shrink-0 text-[#70B5F9]" />
                    <div>
                      <p className="text-xs text-[#98A0B8]">LinkedIn</p>
                      <a
                        href={linkedinHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#F4F6FB] hover:text-[#70B5F9] transition-colors"
                      >
                        mohammad-shahbaz
                        <ExternalLink className="h-3 w-3 opacity-75" />
                      </a>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                  <div>
                    <p className="text-xs text-[#98A0B8]">{pick(lang, "Address", "पता")}</p>
                    <p className="text-[#F4F6FB] leading-relaxed">{addressVal}</p>
                  </div>
                </div>
                <div className="border-t border-white/10 pt-4 text-xs text-[#98A0B8]">
                  {hoursVal}
                </div>
              </div>

              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg border border-[#00D4FF]/50 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/10"
                >
                  {pick(lang, `Open WhatsApp Chat (${waVal})`, `व्हाट्सएप चैट खोलें (${waVal})`)}
                </a>
              ) : (
                <p className="rounded-lg border border-white/10 bg-[#05050A] px-3.5 py-2.5 text-xs text-[#98A0B8]">
                  {pick(
                    lang,
                    "WhatsApp deep link activates automatically once you replace the WhatsApp placeholder in Admin → Site Settings.",
                    "एडमिन → साइट सेटिंग्स में वास्तविक नंबर जोड़ते ही व्हाट्सएप लिंक सक्रिय हो जाएगा।"
                  )}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    ),
  });

  blocks.push({
    id: "contact_location_map",
    sortOrder: (channels?.sortOrder ?? 27) + 0.5,
    node: (
      <section
        key="contact_location_map"
        className="rounded-2xl border border-white/10 bg-[#0C0E18] p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#00D4FF]">
              {pick(lang, formLabels.mapEyebrowEn, formLabels.mapEyebrowHi)}
            </p>
            <h2 className="font-display mt-1 text-xl font-bold text-[#F4F6FB] sm:text-2xl">
              {pick(lang, formLabels.mapHeadingEn, formLabels.mapHeadingHi)}
            </h2>
            <p className="mt-1 text-sm text-[#98A0B8]">{addressVal}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#00D4FF] px-5 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
            >
              <Navigation className="h-3.5 w-3.5" />
              {pick(lang, "Get Directions", "दिशा-निर्देश प्राप्त करें")}
            </a>
            <a
              href={mapsSearchUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#05050A] px-4 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
            >
              {pick(lang, "Open in Google Maps", "गूगल मैप्स में खोलें")}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#05050A]">
          <iframe
            title="SHAHBAZ TECH LABS Location Map"
            src={mapsEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-72 w-full sm:h-80 md:h-96 border-0"
            allowFullScreen
          />
        </div>
        <p className="text-xs text-[#98A0B8]">
          {pick(
            lang,
            `Map search query: "${mapsLocation}". General locality view based on supplied address.`,
            `मैप खोज स्थान: "${mapsLocation}"। दिए गए पते के आधार पर सामान्य क्षेत्र दृश्य।`
          )}
        </p>
      </section>
    ),
  });

  sections
    .filter((s) => s.page === "contact" && s.isCustom && s.isVisible)
    .forEach((sec) => {
      blocks.push({
        id: sec.id,
        sortOrder: sec.sortOrder,
        node: (
          <CmsCustomSectionCard
            key={sec.id}
            sec={sec}
            lang={lang}
            onNavigate={onNavigate}
            onOpenCustomPage={onOpenCustomPage}
            onOpenBlogPost={onOpenBlogPost}
          />
        ),
      });
    });

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-16 sm:px-6 lg:px-8">
      {blocks.sort((a, b) => a.sortOrder - b.sortOrder).map((b) => b.node)}
    </div>
  );
}
