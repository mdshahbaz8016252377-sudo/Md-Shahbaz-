import { ArrowLeft, FileText, Mail, MapPin, Phone, ShieldCheck, Wallet } from "lucide-react";
import type { Language, SiteSetting } from "../types";
import {
  getSettingValue,
  isPlaceholderText,
  pick,
  safeTelHref,
} from "../lib/format";
import type { AppRoute } from "../components/Navbar";

export type LegalDocKind = "privacy-policy" | "terms" | "refund-policy";

interface LegalPageProps {
  kind: LegalDocKind;
  lang: Language;
  settings: SiteSetting[];
  onNavigate: (next: AppRoute) => void;
}

interface LegalSection {
  headingEn: string;
  headingHi: string;
  paragraphsEn: string[];
  paragraphsHi: string[];
  bulletsEn?: string[];
  bulletsHi?: string[];
}

export function LegalPage({ kind, lang, settings, onNavigate }: LegalPageProps) {
  const brand = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const owner = getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const email = getSettingValue(
    settings,
    "contact_email",
    lang,
    "Mdshahbaz8016252377@gmail.com"
  );
  const phone = getSettingValue(settings, "contact_phone", lang, "+91 8016252377");
  const address = getSettingValue(
    settings,
    "business_address",
    lang,
    "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal – 713325, India."
  );
  const telHref = safeTelHref(phone);
  const showPhone = Boolean(phone) && !isPlaceholderText(phone);
  const showEmail = Boolean(email) && !isPlaceholderText(email);
  const showAddress = Boolean(address) && !isPlaceholderText(address);

  const meta: Record<
    LegalDocKind,
    {
      titleEn: string;
      titleHi: string;
      subtitleEn: string;
      subtitleHi: string;
      icon: typeof ShieldCheck;
      sections: LegalSection[];
    }
  > = {
    "privacy-policy": {
      titleEn: "Privacy Policy",
      titleHi: "गोपनीयता नीति",
      subtitleEn: `How ${brand} collects, uses, and protects information submitted through this website.`,
      subtitleHi: `${brand} इस वेबसाइट के माध्यम से प्राप्त जानकारी को कैसे एकत्र, उपयोग और सुरक्षित रखता है।`,
      icon: ShieldCheck,
      sections: [
        {
          headingEn: "1. Information You Provide",
          headingHi: "1. आपके द्वारा प्रदान की जाने वाली जानकारी",
          paragraphsEn: [
            "We only collect personal details that you voluntarily submit through forms on this website.",
          ],
          paragraphsHi: [
            "हम केवल वही व्यक्तिगत विवरण एकत्र करते हैं जो आप इस वेबसाइट के फ़ॉर्म के माध्यम से स्वेच्छा से दर्ज करते हैं।",
          ],
          bulletsEn: [
            "Contact & Enquiry Forms: name, email address, optional phone/WhatsApp number, optional company name, service interest, approximate budget, and project brief.",
            "Client Portal Accounts: registration details, profile information (company name, address, optional GSTIN), project updates/comments, and uploaded project messages.",
            "Payment Proof Submissions: invoice reference, payment method, amount, UTR / transaction reference, and optional remarks submitted for manual verification.",
            "Chat Widget: messages entered into the website assistant when you choose to use it.",
          ],
          bulletsHi: [
            "संपर्क एवं पूछताछ फ़ॉर्म: नाम, ईमेल पता, वैकल्पिक फ़ोन/व्हाट्सएप नंबर, वैकल्पिक कंपनी नाम, सेवा चयन, अनुमानित बजट और प्रोजेक्ट विवरण।",
            "क्लाइंट पोर्टल खाते: पंजीकरण विवरण, प्रोफ़ाइल जानकारी (कंपनी का नाम, पता, वैकल्पिक GSTIN), प्रोजेक्ट अपडेट/टिप्पणियाँ।",
            "भुगतान प्रमाण: चालान संदर्भ, भुगतान माध्यम, राशि, UTR / लेन-देन संदर्भ संख्या और वैकल्पिक टिप्पणी।",
            "चैट विजेट: यदि आप असिस्टेंट का उपयोग करते हैं तो आपके द्वारा भेजे गए संदेश।",
          ],
        },
        {
          headingEn: "2. Local Browser Storage & Sessions",
          headingHi: "2. ब्राउज़र स्टोरेज और सत्र सुरक्षा",
          paragraphsEn: [
            "This site saves your selected display language (English or Hindi) in browser localStorage under the key 'stl_lang' so the interface remembers your preference. Authentication session tokens for the Client Portal and Admin Console are held in memory during your active visit and are not saved to localStorage.",
          ],
          paragraphsHi: [
            "आपकी चुनी हुई भाषा (अंग्रेज़ी या हिंदी) को ब्राउज़र के localStorage में सुरक्षित रखा जाता है। क्लाइंट पोर्टल और एडमिन पैनल के लॉगिन टोकन केवल सक्रिय विज़िट के दौरान मेमोरी में रहते हैं।",
          ],
        },
        {
          headingEn: "3. How We Use Information",
          headingHi: "3. जानकारी का उपयोग",
          paragraphsEn: [
            "We use submitted information strictly to respond to project enquiries, provide client portal access, track active project milestones, issue INR invoices, verify manual UPI/bank payments, and communicate project updates. We do not sell your personal information to third parties.",
          ],
          paragraphsHi: [
            "प्राप्त जानकारी का उपयोग केवल पूछताछ का उत्तर देने, क्लाइंट पोर्टल एक्सेस प्रदान करने, प्रोजेक्ट प्रगति ट्रैक करने, INR चालान जारी करने और मैन्युअल UPI/बैंक भुगतान सत्यापित करने के लिए किया जाता है। हम व्यक्तिगत जानकारी को किसी तीसरे पक्ष को नहीं बेचते।",
          ],
        },
        {
          headingEn: "4. Security Practices & Service Providers",
          headingHi: "4. सुरक्षा उपाय एवं तकनीकी सेवाएं",
          paragraphsEn: [
            "Account passwords are stored using salted cryptographic hashing (scrypt), API inputs are validated on the server, and private client/admin routes enforce role-based access control. Depending on deployment configuration, data and media may be processed by our hosting platform, database storage (MongoDB / server storage), media hosting (Cloudinary), Google Fonts, and optional server-side AI assistance if enabled.",
          ],
          paragraphsHi: [
            "पासवर्ड को scrypt हैशिंग द्वारा सुरक्षित किया जाता है, और निजी रूट पर रोल-आधारित एक्सेस नियंत्रण लागू है। डिप्लॉयमेंट सेटिंग के अनुसार डेटा और मीडिया हमारे होस्टिंग प्लेटफॉर्म, डेटाबेस (MongoDB / सर्वर स्टोरेज), मीडिया होस्टिंग (Cloudinary), Google Fonts और सक्षम होने पर AI असिस्टेंट से संसाधित हो सकते हैं।",
          ],
        },
        {
          headingEn: "5. Your Requests & Contact",
          headingHi: "5. आपके अनुरोध एवं संपर्क",
          paragraphsEn: [
            "To request correction or deletion of your personal enquiry or client portal records, please contact us using the details listed below. Because requirements vary by jurisdiction, this policy is a general operational notice reflecting how this website currently works and does not constitute formal legal advice.",
          ],
          paragraphsHi: [
            "अपनी पूछताछ या खाते के विवरण में सुधार या हटाने के अनुरोध के लिए कृपया नीचे दिए गए संपर्क विवरण पर संपर्क करें। यह नीति वेबसाइट के वास्तविक संचालन पर आधारित सामान्य सूचना है और औपचारिक कानूनी सलाह नहीं है।",
          ],
        },
      ],
    },
    terms: {
      titleEn: "Terms & Conditions",
      titleHi: "नियम एवं शर्तें",
      subtitleEn: `Terms governing the use of the ${brand} website, interactive concept demos, and client portal.`,
      subtitleHi: `${brand} की वेबसाइट, इंटरैक्टिव कॉन्सेप्ट डेमो और क्लाइंट पोर्टल के उपयोग की शर्तें।`,
      icon: FileText,
      sections: [
        {
          headingEn: "1. Website & Interactive Concept Demos",
          headingHi: "1. वेबसाइट और इंटरैक्टिव कॉन्सेप्ट डेमो",
          paragraphsEn: [
            `This website is operated by ${brand} (${owner}). The 32 interactive website, web app, and game showcases featured in the Portfolio are concept demonstrations created to illustrate layout, design, and engineering capabilities. They do not represent third-party client endorsements unless explicitly marked as a published completed project with a verified live URL.`,
          ],
          paragraphsHi: [
            `यह वेबसाइट ${brand} (${owner}) द्वारा संचालित है। पोर्टफोलियो में दिखाए गए 32 इंटरैक्टिव वेबसाइट, ऐप और गेम शोकेस कॉन्सेप्ट डेमो हैं जो डिज़ाइन और तकनीकी क्षमता दर्शाने के लिए बनाए गए हैं।`,
          ],
        },
        {
          headingEn: "2. Project Scoping & Estimates",
          headingHi: "2. प्रोजेक्ट स्कोप और अनुमान",
          paragraphsEn: [
            "Prices shown on the Pricing page and Scope Estimator are indicative INR estimates and may be marked as placeholders until finalized. Actual project scope, timeline, deliverables, and fees are confirmed only through a written quote or invoice issued directly to the client.",
          ],
          paragraphsHi: [
            "मूल्य पृष्ठ और एस्टीमेटर पर दिखाए गए शुल्क अनुमानित INR मान हैं। वास्तविक प्रोजेक्ट कार्यक्षेत्र, समय-सीमा और शुल्क केवल लिखित कोटेशन या जारी चालान द्वारा अंतिम किए जाते हैं।",
          ],
        },
        {
          headingEn: "3. Client Portal Accounts",
          headingHi: "3. क्लाइंट पोर्टल खाते",
          paragraphsEn: [
            "You are responsible for keeping your login credentials confidential and providing accurate contact and billing information. Do not submit duplicate payment references, misleading records, or unauthorized content through portal forms.",
          ],
          paragraphsHi: [
            "अपने लॉगिन क्रेडेंशियल सुरक्षित रखना और सही संपर्क/बिलिंग विवरण प्रदान करना आपकी ज़िम्मेदारी है। कृपया पोर्टल फ़ॉर्म के माध्यम से गलत या डुप्लीकेट भुगतान संदर्भ न भेजें।",
          ],
        },
        {
          headingEn: "4. Intellectual Property & Handover",
          headingHi: "4. बौद्धिक संपदा और हैंडओवर",
          paragraphsEn: [
            "Brand assets, source code, and site content displayed on this website remain the property of their respective owners. For custom client work, ownership and handover terms are defined in the written project agreement or invoice between the client and the studio upon completion of agreed payments.",
          ],
          paragraphsHi: [
            "इस वेबसाइट की सामग्री और ब्रांड संपत्तियां उनके संबंधित स्वामियों की हैं। कस्टम प्रोजेक्ट के लिए कोड और स्वामित्व हैंडओवर की शर्तें लिखित समझौते और सहमत भुगतान पूर्ण होने के अनुसार लागू होती हैं।",
          ],
        },
        {
          headingEn: "5. Acceptable Use & Availability",
          headingHi: "5. स्वीकार्य उपयोग और उपलब्धता",
          paragraphsEn: [
            "You agree not to attempt unauthorized access, scrape private APIs, or disrupt the website. We strive to keep public pages and demo previews available, but uninterrupted uptime or error-free operation is not guaranteed.",
          ],
          paragraphsHi: [
            "आप अनधिकृत एक्सेस, निजी API दुरुपयोग या वेबसाइट बाधित करने का प्रयास न करने के लिए सहमत हैं। हम वेबसाइट को सुलभ रखने का प्रयास करते हैं, लेकिन निरंतर अपटाइम की गारंटी नहीं है।",
          ],
        },
      ],
    },
    "refund-policy": {
      titleEn: "Refund, Cancellation & Payment Policy",
      titleHi: "रिफंड, रद्दीकरण और भुगतान नीति",
      subtitleEn: `Clear overview of how manual INR payments, verification, cancellations, and refund requests work at ${brand}.`,
      subtitleHi: `${brand} में मैन्युअल INR भुगतान, सत्यापन, रद्दीकरण और रिफंड अनुरोध कैसे काम करते हैं।`,
      icon: Wallet,
      sections: [
        {
          headingEn: "1. Currency & Manual Payment Workflow",
          headingHi: "1. मुद्रा और मैन्युअल भुगतान प्रक्रिया",
          paragraphsEn: [
            "All invoices and project quotes on this website are denominated in Indian Rupees (INR ₹). Payments are completed directly via UPI or bank transfer to avoid mandatory payment gateway fees. This website does not collect card details or process automated online charges.",
          ],
          paragraphsHi: [
            "इस वेबसाइट के सभी चालान और कोटेशन भारतीय रुपये (INR ₹) में हैं। भुगतान गेटवे शुल्क से बचने के लिए भुगतान सीधे UPI या बैंक ट्रांसफर से किया जाता है। यह वेबसाइट कार्ड विवरण नहीं लेती।",
          ],
        },
        {
          headingEn: "2. Payment Verification Status",
          headingHi: "2. भुगतान सत्यापन स्थिति",
          paragraphsEn: [
            "Every UTR or transaction reference submitted through the Client Portal or Payment page starts with status 'Pending Verification' (PENDING_VERIFICATION). No invoice is marked Paid until the incoming transfer is manually verified against the official bank or UPI statement. Duplicate UTR submissions are rejected.",
          ],
          paragraphsHi: [
            "क्लाइंट पोर्टल या भुगतान पृष्ठ पर जमा किया गया हर UTR पहले 'सत्यापन लंबित' (PENDING_VERIFICATION) स्थिति में रहता है। बैंक/UPI स्टेटमेंट से पुष्टि होने के बाद ही चालान को 'भुगतान हो गया' चिह्नित किया जाता है।",
          ],
        },
        {
          headingEn: "3. Third-Party Costs & Hosting",
          headingHi: "3. तृतीय-पक्ष शुल्क और होस्टिंग",
          paragraphsEn: [
            "Any external services purchased in the client's name—such as custom domain names (.com/.in), paid cloud hosting, premium plugins, or third-party API subscriptions—are billed directly by those providers and are governed by their own refund policies.",
          ],
          paragraphsHi: [
            "क्लाइंट के नाम से खरीदी गई बाहरी सेवाएं—जैसे डोमेन (.com/.in), पेड क्लाउड होस्टिंग, या तृतीय-पक्ष API सब्सक्रिप्शन—संबंधित प्रदाता की रिफंड नीतियों के अधीन होती हैं।",
          ],
        },
        {
          headingEn: "4. Cancellation & Refund Requests",
          headingHi: "4. रद्दीकरण और रिफंड अनुरोध",
          paragraphsEn: [
            "Because this website does not run automated payment refunds, any request to cancel an active project, pause a milestone, or discuss a refund must be sent directly to us by email or phone with your invoice number and payment reference. Eligibility and any applicable amount depend on the specific written project quote, milestone status, and work already completed prior to the cancellation request.",
          ],
          paragraphsHi: [
            "यह वेबसाइट स्वचालित रिफंड प्रोसेस नहीं करती। किसी सक्रिय प्रोजेक्ट को रद्द करने या रिफंड पर चर्चा करने के लिए कृपया अपने चालान नंबर और भुगतान संदर्भ के साथ सीधे ईमेल या फ़ोन से संपर्क करें। पात्रता सहमत कोटेशन और पहले से पूर्ण किए गए कार्य पर निर्भर करेगी।",
          ],
        },
      ],
    },
  };

  const doc = meta[kind];
  const Icon = doc.icon;

  const tabs: Array<{ id: LegalDocKind; en: string; hi: string }> = [
    { id: "privacy-policy", en: "Privacy Policy", hi: "गोपनीयता नीति" },
    { id: "terms", en: "Terms & Conditions", hi: "नियम एवं शर्तें" },
    { id: "refund-policy", en: "Refund & Payment Policy", hi: "रिफंड एवं भुगतान नीति" },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
      <div>
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#00D4FF] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {pick(lang, "Back to Home", "होम पर वापस जाएं")}
        </button>

        <div className="mt-5 flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#00D4FF]/35 bg-[#00D4FF]/10 text-[#00D4FF]">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#F4F6FB] sm:text-4xl">
              {pick(lang, doc.titleEn, doc.titleHi)}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
              {pick(lang, doc.subtitleEn, doc.subtitleHi)}
            </p>
          </div>
        </div>

        <nav
          aria-label={pick(lang, "Legal policy pages", "कानूनी नीति पृष्ठ")}
          className="mt-6 flex flex-wrap gap-2"
        >
          {tabs.map((t) => {
            const active = t.id === kind;
            return (
              <button
                key={t.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onNavigate(t.id)}
                className={`cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#00D4FF] bg-[#00D4FF]/15 text-[#00D4FF]"
                    : "border-white/15 bg-[#0C0E18] text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                {pick(lang, t.en, t.hi)}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-6">
        {doc.sections.map((section) => (
          <section
            key={section.headingEn}
            className="rounded-2xl border border-white/10 bg-[#0C0E18] p-6 space-y-3"
          >
            <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
              {pick(lang, section.headingEn, section.headingHi)}
            </h2>
            {(lang === "hi" ? section.paragraphsHi : section.paragraphsEn).map((para, i) => (
              <p key={i} className="text-sm leading-relaxed text-[#D1D5DB]">
                {para}
              </p>
            ))}
            {(lang === "hi" ? section.bulletsHi : section.bulletsEn) && (
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#D1D5DB]">
                {(lang === "hi" ? section.bulletsHi : section.bulletsEn)?.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <section className="rounded-2xl border border-[#00D4FF]/25 bg-[#0C0E18] p-6 space-y-3">
          <h2 className="font-display text-base font-bold text-[#F4F6FB]">
            {pick(lang, "Official Contact Details", "आधिकारिक संपर्क विवरण")}
          </h2>
          <p className="text-xs text-[#98A0B8]">
            {owner} <span aria-hidden="true">·</span> {brand}
          </p>
          <div className="space-y-2 text-sm text-[#D1D5DB]">
            {showEmail && (
              <p className="flex items-center gap-2 break-all">
                <Mail className="h-4 w-4 shrink-0 text-[#00D4FF]" />
                <a href={`mailto:${email.trim()}`} className="hover:text-[#00D4FF] hover:underline">
                  {email}
                </a>
              </p>
            )}
            {showPhone && (
              <p className="flex items-center gap-2 font-mono tabular-nums">
                <Phone className="h-4 w-4 shrink-0 text-[#00D4FF]" />
                {telHref ? (
                  <a href={telHref} className="hover:text-[#00D4FF] hover:underline">
                    {phone}
                  </a>
                ) : (
                  <span>{phone}</span>
                )}
              </p>
            )}
            {showAddress && (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                <span>{address}</span>
              </p>
            )}
          </div>
          <p className="border-t border-white/10 pt-3 text-[11px] leading-relaxed text-[#98A0B8]">
            {pick(
              lang,
              "Note: These policy statements accurately reflect the current operational behavior of this website and are provided as a baseline notice. For specific statutory or industry-regulated compliance advice, consult a qualified legal professional.",
              "नोट: ये नीतियां इस वेबसाइट के वर्तमान वास्तविक संचालन को दर्शाती हैं। विशिष्ट वैधानिक या कानूनी सलाह के लिए कृपया योग्य कानूनी विशेषज्ञ से परामर्श लें।"
            )}
          </p>
        </section>
      </div>
    </div>
  );
}
